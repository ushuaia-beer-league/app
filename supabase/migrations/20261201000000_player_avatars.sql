-- Avatars: a picture for each player account.
--
-- Two sources, and they are kept apart because one is the league's and the other
-- is personal data. The catalogue (gloves, a puck, a stick, a beer...) is drawn
-- and uploaded by the league from the panel, lives in the public `media` bucket
-- under `avatars/`, and anybody may see it. An own photo is a picture of a
-- person: it lives in a private bucket, in a folder named after the account,
-- and only the account holder and the people who already see the account
-- (sporting management and the general administrator, the readers of
-- `player_accounts`) may read it. It never reaches the public site, the seed,
-- an export or a log.

-- ---------------------------------------------------------------------------
-- Buckets
-- ---------------------------------------------------------------------------

-- Production's `media` bucket was created by hand (see
-- 20260803212929_sponsors_and_photos.sql). A fresh stack has none, so the
-- catalogue, the gallery and the sponsors could not upload anything there. This
-- creates it with the shape production has and leaves an existing one alone.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

-- The panel crops and scales a photo to a 256-pixel JPEG square before it leaves
-- the browser, which is a few dozen kilobytes. The limit is what holds when the
-- browser does not.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatar-photos', 'avatar-photos', false, 262144, array['image/jpeg'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- The catalogue
-- ---------------------------------------------------------------------------

create table public.avatars (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- The object path inside the `media` bucket, never a URL, like sponsors and photos.
  image_path text not null,
  display_order smallint not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint avatars_name_present check (char_length(btrim(name)) between 1 and 60),
  constraint avatars_image_path_present check (length(btrim(image_path)) > 0),
  constraint avatars_image_path_unique unique (image_path)
);

comment on table public.avatars is
  'The pictures a player may choose for their account, uploaded by communications or the general administrator. Deactivate one to retire it; delete only one nobody chose.';
comment on column public.avatars.active is
  'An inactive avatar is no longer offered, and accounts that chose it show their initials until it is reactivated or they choose again.';

create index avatars_order_idx on public.avatars (display_order, name);

create trigger avatars_set_updated_at
  before update on public.avatars
  for each row execute function private.set_updated_at();

alter table public.avatars enable row level security;

revoke all on table public.avatars from public, anon, authenticated;
grant select on table public.avatars to anon, authenticated;
grant insert, update, delete on table public.avatars to authenticated;

-- Two select policies rather than one with an `or`: `can_manage_content()` is not
-- executable by anon, and a visitor only ever needs the active rows.
create policy avatars_select_active on public.avatars
  for select to anon, authenticated
  using (active);

create policy avatars_select_content_admin on public.avatars
  for select to authenticated
  using ((select private.can_manage_content()));

create policy avatars_insert_content_admin on public.avatars
  for insert to authenticated
  with check ((select private.can_manage_content()));

create policy avatars_update_content_admin on public.avatars
  for update to authenticated
  using ((select private.can_manage_content()))
  with check ((select private.can_manage_content()));

create policy avatars_delete_content_admin on public.avatars
  for delete to authenticated
  using ((select private.can_manage_content()));

-- ---------------------------------------------------------------------------
-- Each account's choice
-- ---------------------------------------------------------------------------

create table public.account_avatars (
  user_id uuid primary key references public.player_accounts (user_id) on delete cascade,
  -- Restrict: an avatar somebody chose is deactivated, never deleted from under them.
  avatar_id uuid references public.avatars (id) on delete restrict,
  photo_path text,
  updated_at timestamptz not null default now(),
  constraint account_avatars_one_source check ((avatar_id is null) <> (photo_path is null)),
  constraint account_avatars_own_photo check (photo_path is null or photo_path = user_id::text || '/avatar.jpg')
);

comment on table public.account_avatars is
  'The avatar of an account: a catalogue avatar or the account''s own photo, never both. No row means initials. Written only through set_my_avatar().';

create index account_avatars_avatar_idx on public.account_avatars (avatar_id) where avatar_id is not null;

alter table public.account_avatars enable row level security;

revoke all on table public.account_avatars from public, anon, authenticated;
grant select on table public.account_avatars to authenticated;

create policy account_avatars_select_owner_or_sport_admin on public.account_avatars
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.can_manage_sport()));

create function private.set_my_avatar(p_avatar_id uuid, p_photo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  photo text;
begin
  if me is null or not exists (select 1 from public.player_accounts where user_id = me) then
    raise exception 'A player account is required' using errcode = '42501';
  end if;
  if p_avatar_id is not null and coalesce(p_photo, false) then
    raise exception 'Choose a catalogue avatar or an own photo, not both' using errcode = '22023';
  end if;

  if p_avatar_id is not null then
    perform 1 from public.avatars where id = p_avatar_id and active for share;
    if not found then
      raise exception 'This avatar is not available' using errcode = '22023';
    end if;
    insert into public.account_avatars (user_id, avatar_id, photo_path)
    values (me, p_avatar_id, null)
    on conflict (user_id) do update set avatar_id = excluded.avatar_id, photo_path = null, updated_at = now();
  elsif coalesce(p_photo, false) then
    photo := me::text || '/avatar.jpg';
    if not exists (select 1 from storage.objects where bucket_id = 'avatar-photos' and name = photo) then
      raise exception 'Upload the photo before choosing it' using errcode = '22023';
    end if;
    insert into public.account_avatars (user_id, avatar_id, photo_path)
    values (me, null, photo)
    on conflict (user_id) do update set avatar_id = null, photo_path = excluded.photo_path, updated_at = now();
  else
    delete from public.account_avatars where user_id = me;
  end if;
end;
$$;

create function public.set_my_avatar(p_avatar_id uuid default null, p_photo boolean default false)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.set_my_avatar(p_avatar_id, p_photo);
$$;

comment on function public.set_my_avatar(uuid, boolean) is
  'Sets the caller''s avatar: an active catalogue avatar, the photo already uploaded to avatar-photos/<user_id>/avatar.jpg, or neither (initials). Answers only for the caller.';

revoke execute on function private.set_my_avatar(uuid, boolean), public.set_my_avatar(uuid, boolean)
  from public, anon, authenticated;
grant execute on function private.set_my_avatar(uuid, boolean), public.set_my_avatar(uuid, boolean)
  to authenticated;

-- ---------------------------------------------------------------------------
-- Own photos in storage
-- ---------------------------------------------------------------------------

-- One object per account, at a fixed path, so a new photo replaces the old one
-- and a player can never fill the bucket. Writing needs a player account.
create policy avatar_photos_read_owner_or_sport_admin on storage.objects
  for select to authenticated
  using (
    bucket_id = 'avatar-photos'
    and (name = (select auth.uid())::text || '/avatar.jpg' or (select private.can_manage_sport()))
  );

create policy avatar_photos_insert_owner on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatar-photos'
    and name = (select auth.uid())::text || '/avatar.jpg'
    and exists (select 1 from public.player_accounts a where a.user_id = (select auth.uid()))
  );

create policy avatar_photos_update_owner on storage.objects
  for update to authenticated
  using (bucket_id = 'avatar-photos' and name = (select auth.uid())::text || '/avatar.jpg')
  with check (
    bucket_id = 'avatar-photos'
    and name = (select auth.uid())::text || '/avatar.jpg'
    and exists (select 1 from public.player_accounts a where a.user_id = (select auth.uid()))
  );

create policy avatar_photos_delete_owner on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatar-photos' and name = (select auth.uid())::text || '/avatar.jpg');
