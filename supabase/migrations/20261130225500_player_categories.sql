alter table private.player_registration
  add constraint player_registration_canonical_sport_level
  check (sport_level in ('principiante', 'intermedio', 'avanzado')) not valid;

-- Keep valid legacy values and normalize the known legacy beginner label.
update private.player_registration
set sport_level = case lower(btrim(sport_level)) when 'inicial' then 'principiante' else lower(btrim(sport_level)) end
where lower(btrim(sport_level)) in ('inicial', 'principiante', 'intermedio', 'avanzado')
  and sport_level <> case lower(btrim(sport_level)) when 'inicial' then 'principiante' else lower(btrim(sport_level)) end;

-- Store the canonical lower-case value whatever casing the form sends.
create or replace function private.save_player_registration(
  p_user_id uuid, p_username text, p_full_name text, p_document text, p_birth_date date,
  p_phone text, p_position text, p_sport_level text, p_declared_tournament text, p_declared_member boolean
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_user_id then
    raise exception 'An account can only register itself' using errcode = '42501';
  end if;
  if p_birth_date is null or p_birth_date > current_date then
    raise exception 'Invalid birth date' using errcode = '22023';
  end if;

  insert into public.player_accounts (user_id, username, full_name)
  values (p_user_id, lower(btrim(p_username)), btrim(p_full_name))
  on conflict (user_id) do nothing;

  insert into private.player_registration (
    user_id, document, birth_date, phone, position, sport_level, declared_tournament, declared_member
  ) values (
    p_user_id, upper(btrim(p_document)), p_birth_date, btrim(p_phone),
    btrim(p_position), lower(btrim(p_sport_level)), p_declared_tournament, p_declared_member
  ) on conflict (user_id) do update set
    document = excluded.document, birth_date = excluded.birth_date, phone = excluded.phone,
    position = excluded.position, sport_level = excluded.sport_level,
    declared_tournament = excluded.declared_tournament, declared_member = excluded.declared_member;
end;
$$;

create table private.player_categories (
  player_id uuid primary key references public.players(id) on delete cascade,
  category integer not null check (category > 0)
);
alter table private.player_categories enable row level security;
revoke all on private.player_categories from public, anon, authenticated;

create function private.list_player_segments()
returns table (record_key text, player_id uuid, full_name text, sport_level text, category integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(private.can_manage_sport(), false) then
    raise exception 'Sporting administration is required' using errcode = '42501';
  end if;

  return query
  select coalesce(p.id::text, 'account:' || a.user_id::text), p.id, coalesce(p.full_name, a.full_name),
    case lower(btrim(coalesce(r.sport_level, p.level)))
      when 'inicial' then 'principiante' when 'principiante' then 'principiante'
      when 'intermedio' then 'intermedio' when 'avanzado' then 'avanzado'
    end,
    c.category
  from public.players p
  full join public.player_accounts a on a.player_id = p.id
  left join private.player_registration r on r.user_id = a.user_id
  left join private.player_categories c on c.player_id = p.id;
end;
$$;

create function public.list_player_segments()
returns table (record_key text, player_id uuid, full_name text, sport_level text, category integer)
language sql stable security invoker set search_path = ''
as $$ select * from private.list_player_segments(); $$;

create function private.save_player_category(p_player_id uuid, p_category integer)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(private.can_manage_sport(), false) then
    raise exception 'Sporting administration is required' using errcode = '42501';
  end if;
  if p_category is null then
    delete from private.player_categories where player_id = p_player_id;
  else
    insert into private.player_categories (player_id, category) values (p_player_id, p_category)
    on conflict (player_id) do update set category = excluded.category;
  end if;
end;
$$;

create function public.save_player_category(p_player_id uuid, p_category integer default null)
returns void language sql security invoker set search_path = ''
as $$ select private.save_player_category(p_player_id, p_category); $$;

revoke all on function public.list_player_segments(), private.list_player_segments(),
  public.save_player_category(uuid,integer), private.save_player_category(uuid,integer)
  from public, anon, authenticated;
grant execute on function public.list_player_segments(), private.list_player_segments(),
  public.save_player_category(uuid,integer), private.save_player_category(uuid,integer)
  to authenticated;
