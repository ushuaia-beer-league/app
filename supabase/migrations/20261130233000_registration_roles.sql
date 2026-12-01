-- The registration form now asks how the person signs up (player or substitute),
-- whether a player wants to stay on as a substitute when no spot is left, and
-- whether they also want to referee or work the scoring table. These are declared
-- preferences, private like the rest of the registration: nobody is put on a roster
-- by them. Rows registered before this question have no role and are left alone.
alter table private.player_registration
  add column wants_referee boolean not null default false,
  add column wants_table boolean not null default false,
  add column registration_role text check (registration_role in ('player', 'substitute')),
  add column substitute_if_full boolean not null default false,
  add constraint player_registration_substitute_if_full_needs_player
    check (not substitute_if_full or registration_role = 'player');

drop function public.save_player_registration(uuid, text, text, text, date, text, text, text, text, boolean);
drop function private.save_player_registration(uuid, text, text, text, date, text, text, text, text, boolean);

create function private.save_player_registration(
  p_user_id uuid, p_username text, p_full_name text, p_document text, p_birth_date date,
  p_phone text, p_position text, p_sport_level text, p_declared_tournament text, p_declared_member boolean,
  p_wants_referee boolean, p_wants_table boolean, p_registration_role text, p_substitute_if_full boolean
) returns void language plpgsql security definer set search_path = ''
as $$
declare role_value text := lower(btrim(p_registration_role));
begin
  if auth.uid() is null or auth.uid() is distinct from p_user_id then
    raise exception 'An account can only register itself' using errcode = '42501';
  end if;
  if p_birth_date is null or p_birth_date > current_date then
    raise exception 'Invalid birth date' using errcode = '22023';
  end if;
  if role_value is null or role_value not in ('player', 'substitute') then
    raise exception 'Choose to register as a player or as a substitute' using errcode = '22023';
  end if;

  insert into public.player_accounts (user_id, username, full_name)
  values (p_user_id, lower(btrim(p_username)), btrim(p_full_name))
  on conflict (user_id) do nothing;

  insert into private.player_registration (
    user_id, document, birth_date, phone, position, sport_level, declared_tournament, declared_member,
    wants_referee, wants_table, registration_role, substitute_if_full
  ) values (
    p_user_id, upper(btrim(p_document)), p_birth_date, btrim(p_phone),
    private.canonical_sport_position(p_position), lower(btrim(p_sport_level)),
    p_declared_tournament, p_declared_member,
    coalesce(p_wants_referee, false), coalesce(p_wants_table, false), role_value,
    coalesce(p_substitute_if_full, false)
  ) on conflict (user_id) do update set
    document = excluded.document, birth_date = excluded.birth_date, phone = excluded.phone,
    position = excluded.position, sport_level = excluded.sport_level,
    declared_tournament = excluded.declared_tournament, declared_member = excluded.declared_member,
    wants_referee = excluded.wants_referee, wants_table = excluded.wants_table,
    registration_role = excluded.registration_role, substitute_if_full = excluded.substitute_if_full;
end;
$$;

create function public.save_player_registration(
  p_user_id uuid, p_username text, p_full_name text, p_document text, p_birth_date date,
  p_phone text, p_position text, p_sport_level text, p_declared_tournament text, p_declared_member boolean,
  p_wants_referee boolean, p_wants_table boolean, p_registration_role text, p_substitute_if_full boolean
) returns void language sql security invoker set search_path = ''
as $$
  select private.save_player_registration(
    p_user_id, p_username, p_full_name, p_document, p_birth_date, p_phone,
    p_position, p_sport_level, p_declared_tournament, p_declared_member,
    p_wants_referee, p_wants_table, p_registration_role, p_substitute_if_full
  );
$$;

-- The export gains the four answers. They stay blank for people who registered
-- before the question existed, so a "No" in the file is always somebody's answer.
drop function public.export_member_directory();
drop function private.export_member_directory();

create function private.export_member_directory()
returns table (
  entry_key text, statement_id uuid, player_id uuid, full_name text, username text, document text,
  birth_date date, email text, phone text, sport_position text, sport_level text, declared_tournament text,
  active_tournaments text, declared_member boolean, membership_active boolean, fee_cents integer,
  season_year smallint, competition text, payments_cents integer[], payment_methods text[],
  payment_dates date[], balance_cents integer, due_on date,
  registration_role text, substitute_if_full boolean, wants_referee boolean, wants_table boolean
) language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(private.can_manage_league(), false) then
    raise exception 'League administration is required' using errcode = '42501';
  end if;
  return query
  select coalesce(m.id::text, 'account:' || a.user_id::text, 'player:' || ls.player_id::text),
    m.id, coalesce(m.player_id, a.player_id, ls.player_id),
    coalesce(a.full_name, pl.full_name, m.source_name), a.username, r.document, r.birth_date, u.email::text,
    r.phone, coalesce(r.position, pl.position), coalesce(r.sport_level, pl.level), r.declared_tournament,
    roster.tournaments, r.declared_member, coalesce(ls.active, false), ls.fee_cents,
    m.season_year, c.name, m.payments_cents, d.payment_methods, d.payment_dates, m.balance_cents, d.due_on,
    r.registration_role,
    case when r.registration_role is not null then r.substitute_if_full end,
    case when r.registration_role is not null then r.wants_referee end,
    case when r.registration_role is not null then r.wants_table end
  from public.membership_statements m
  full join public.player_accounts a on a.player_id = m.player_id
  full join private.league_memberships ls on ls.player_id = coalesce(m.player_id, a.player_id)
  left join auth.users u on u.id = a.user_id
  left join private.player_registration r on r.user_id = a.user_id
  left join public.players pl on pl.id = coalesce(m.player_id, a.player_id, ls.player_id)
  left join public.competitions c on c.key = m.competition_key
  left join private.membership_statement_details d on d.statement_id = m.id
  left join lateral (
    select string_agg(distinct tc.name, ' / ' order by tc.name) as tournaments
    from public.team_players tp
    join public.seasons ts on ts.id = tp.season_id and ts.status = 'active'
    join public.competitions tc on tc.key = tp.competition_key and tc.active
    where tp.player_id = pl.id and tp.active
  ) roster on true;
end;
$$;

create function public.export_member_directory()
returns table (
  entry_key text, statement_id uuid, player_id uuid, full_name text, username text, document text,
  birth_date date, email text, phone text, sport_position text, sport_level text, declared_tournament text,
  active_tournaments text, declared_member boolean, membership_active boolean, fee_cents integer,
  season_year smallint, competition text, payments_cents integer[], payment_methods text[],
  payment_dates date[], balance_cents integer, due_on date,
  registration_role text, substitute_if_full boolean, wants_referee boolean, wants_table boolean
) language sql stable security invoker set search_path = ''
as $$ select * from private.export_member_directory(); $$;

do $$
declare schema_name text;
declare signature text;
begin
  foreach schema_name in array array['public', 'private'] loop
    foreach signature in array array[
      'save_player_registration(uuid,text,text,text,date,text,text,text,text,boolean,boolean,boolean,text,boolean)',
      'export_member_directory()'
    ] loop
      execute format('revoke all on function %I.%s from public, anon, authenticated', schema_name, signature);
      execute format('grant execute on function %I.%s to authenticated', schema_name, signature);
    end loop;
  end loop;
end;
$$;
