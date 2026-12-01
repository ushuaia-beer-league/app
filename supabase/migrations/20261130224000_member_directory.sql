-- Registration details and membership status are separate from public sporting data.
create table private.player_registration (
  user_id uuid primary key references public.player_accounts(user_id) on delete cascade,
  document text not null check (document ~ '^[0-9A-Za-z][0-9A-Za-z.-]{4,19}$'),
  birth_date date not null check (birth_date >= date '1900-01-01'),
  phone text not null check (phone ~ '^[+]?[0-9 .()-]{7,24}$' and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 7),
  position text not null check (length(btrim(position)) between 1 and 60),
  sport_level text not null check (length(btrim(sport_level)) between 1 and 60),
  declared_tournament text not null check (declared_tournament in ('beer', 'wubl', 'both', 'none')),
  declared_member boolean not null
);

create table private.league_memberships (
  player_id uuid primary key references public.players(id),
  active boolean not null,
  fee_cents integer check (fee_cents > 0),
  check (active or fee_cents is null)
);

create table private.membership_statement_details (
  statement_id uuid primary key references public.membership_statements(id) on delete cascade,
  due_on date,
  payment_methods text[] not null,
  payment_dates date[] not null,
  check (cardinality(payment_methods) = cardinality(payment_dates) and cardinality(payment_methods) <= 3)
);

alter table private.player_registration enable row level security;
alter table private.league_memberships enable row level security;
alter table private.membership_statement_details enable row level security;
revoke all on private.player_registration, private.league_memberships, private.membership_statement_details from public, anon, authenticated;

create function private.save_player_registration(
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
    btrim(p_position), btrim(p_sport_level), p_declared_tournament, p_declared_member
  ) on conflict (user_id) do update set
    document = excluded.document, birth_date = excluded.birth_date, phone = excluded.phone,
    position = excluded.position, sport_level = excluded.sport_level,
    declared_tournament = excluded.declared_tournament, declared_member = excluded.declared_member;
end;
$$;

create function public.save_player_registration(
  p_user_id uuid, p_username text, p_full_name text, p_document text, p_birth_date date,
  p_phone text, p_position text, p_sport_level text, p_declared_tournament text, p_declared_member boolean
) returns void language sql security invoker set search_path = ''
as $$
  select private.save_player_registration(
    p_user_id, p_username, p_full_name, p_document, p_birth_date, p_phone,
    p_position, p_sport_level, p_declared_tournament, p_declared_member
  );
$$;

create function private.has_player_registration(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_user_id = auth.uid() and exists (
    select 1 from private.player_registration where user_id = p_user_id
  );
$$;

create function public.has_player_registration(p_user_id uuid)
returns boolean language sql stable security invoker set search_path = ''
as $$ select private.has_player_registration(p_user_id); $$;

create function private.save_league_membership(p_player_id uuid, p_active boolean, p_fee_cents integer)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(private.can_manage_league(), false) then
    raise exception 'League administration is required' using errcode = '42501';
  end if;
  insert into private.league_memberships (player_id, active, fee_cents)
  values (p_player_id, p_active, p_fee_cents)
  on conflict (player_id) do update set active = excluded.active, fee_cents = excluded.fee_cents;
end;
$$;

create function public.save_league_membership(p_player_id uuid, p_active boolean, p_fee_cents integer default null)
returns void language sql security invoker set search_path = ''
as $$ select private.save_league_membership(p_player_id, p_active, p_fee_cents); $$;

create function private.save_membership_payment_details(
  p_statement_id uuid, p_payment_methods text[], p_payment_dates date[], p_due_on date
) returns void language plpgsql security definer set search_path = ''
as $$
declare payment_count integer;
begin
  if auth.uid() is null or not coalesce(private.can_manage_league(), false) then
    raise exception 'League administration is required' using errcode = '42501';
  end if;
  select cardinality(payments_cents) into payment_count from public.membership_statements where id = p_statement_id;
  if not found or cardinality(p_payment_methods) is distinct from payment_count
    or cardinality(p_payment_dates) is distinct from payment_count
    or exists (select 1 from unnest(p_payment_methods) m where char_length(m) > 60) then
    raise exception 'Invalid payment details' using errcode = '22023';
  end if;
  insert into private.membership_statement_details (statement_id, payment_methods, payment_dates, due_on)
  values (p_statement_id, p_payment_methods, p_payment_dates, p_due_on)
  on conflict (statement_id) do update set
    payment_methods = excluded.payment_methods, payment_dates = excluded.payment_dates, due_on = excluded.due_on;
end;
$$;

create function public.save_membership_payment_details(
  p_statement_id uuid, p_payment_methods text[], p_payment_dates date[], p_due_on date default null
) returns void language sql security invoker set search_path = ''
as $$
  select private.save_membership_payment_details(p_statement_id, p_payment_methods, p_payment_dates, p_due_on);
$$;

create function private.export_member_directory()
returns table (
  entry_key text, statement_id uuid, player_id uuid, full_name text, username text, document text,
  birth_date date, email text, phone text, sport_position text, sport_level text, declared_tournament text,
  active_tournaments text, declared_member boolean, membership_active boolean, fee_cents integer,
  season_year smallint, competition text, payments_cents integer[], payment_methods text[],
  payment_dates date[], balance_cents integer, due_on date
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
    m.season_year, c.name, m.payments_cents, d.payment_methods, d.payment_dates, m.balance_cents, d.due_on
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
  payment_dates date[], balance_cents integer, due_on date
) language sql stable security invoker set search_path = ''
as $$ select * from private.export_member_directory(); $$;

do $$
declare schema_name text;
declare signature text;
begin
  foreach schema_name in array array['public', 'private'] loop
    foreach signature in array array[
      'save_player_registration(uuid,text,text,text,date,text,text,text,text,boolean)',
      'has_player_registration(uuid)', 'save_league_membership(uuid,boolean,integer)',
      'save_membership_payment_details(uuid,text[],date[],date)', 'export_member_directory()'
    ] loop
      execute format('revoke all on function %I.%s from public, anon, authenticated', schema_name, signature);
      execute format('grant execute on function %I.%s to authenticated', schema_name, signature);
    end loop;
  end loop;
end;
$$;

create function private.membership_editor(p_statement_id uuid, p_player_id uuid)
returns table (membership_active boolean, fee_cents integer, due_on date, payment_methods text[], payment_dates date[])
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(private.can_manage_league(), false) then
    raise exception 'League administration is required' using errcode = '42501';
  end if;
  return query
  select coalesce(m.active, false), m.fee_cents, d.due_on, d.payment_methods, d.payment_dates
  from (select 1) base
  left join private.league_memberships m on m.player_id = p_player_id
  left join private.membership_statement_details d on d.statement_id = p_statement_id;
end;
$$;
create function public.membership_editor(p_statement_id uuid default null, p_player_id uuid default null)
returns table (membership_active boolean, fee_cents integer, due_on date, payment_methods text[], payment_dates date[])
language sql stable security invoker set search_path = ''
as $$ select * from private.membership_editor(p_statement_id, p_player_id); $$;
revoke all on function public.membership_editor(uuid, uuid), private.membership_editor(uuid, uuid) from public, anon, authenticated;
grant execute on function public.membership_editor(uuid, uuid), private.membership_editor(uuid, uuid) to authenticated;
