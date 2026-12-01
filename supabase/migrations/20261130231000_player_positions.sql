-- The registration form now offers four positions as checkboxes, at most two
-- ticked. Older free-text answers stay as typed; every new write is stored as the
-- ticked values, once each, in display order (for example `defensa,center`).
alter table private.player_registration
  add constraint player_registration_canonical_position
  check (position ~ '^(arquero|defensa|ala|center)(,(arquero|defensa|ala|center))?$') not valid;

create function private.canonical_sport_position(p_position text)
returns text language sql immutable set search_path = ''
as $$
  select string_agg(value, ',' order by array_position(array['arquero', 'defensa', 'ala', 'center'], value))
  from (select distinct lower(btrim(part)) as value from unnest(string_to_array(p_position, ',')) part) parts
  where value <> '';
$$;
revoke all on function private.canonical_sport_position(text) from public, anon, authenticated;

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
    private.canonical_sport_position(p_position), lower(btrim(p_sport_level)),
    p_declared_tournament, p_declared_member
  ) on conflict (user_id) do update set
    document = excluded.document, birth_date = excluded.birth_date, phone = excluded.phone,
    position = excluded.position, sport_level = excluded.sport_level,
    declared_tournament = excluded.declared_tournament, declared_member = excluded.declared_member;
end;
$$;
