-- Who may read and write a tournament call.
--
-- A call is the league announcing its next tournament. The public site shows
-- every call that is not a draft, so a draft must stay invisible to visitors and
-- to every administrator except the one who may publish it, and only the general
-- administrator may create, edit, publish or cancel one.
--
-- Runs inside a transaction that is rolled back, like the other probes:
--
--   psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/tests/tournament-calls.sql
begin;

insert into public.admins(email, role) values
  ('calls-general@example.test', 'general_administrator'),
  ('calls-sport@example.test', 'sporting_management'),
  ('calls-comms@example.test', 'communications');

insert into public.tournament_calls(id, name, status, starts_on, venue) values
  ('81560000-0000-4000-8000-000000000001', 'Calls Test Draft', 'draft', '2027-03-06', 'bahia'),
  ('81560000-0000-4000-8000-000000000002', 'Calls Test Open', 'open', '2027-03-13', 'poli'),
  ('81560000-0000-4000-8000-000000000003', 'Calls Test Cancelled', 'cancelled', null, null);

-- A visitor reads what is published and writes nothing.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

do $$
begin
  assert (select count(*) from public.tournament_calls where name like 'Calls Test %') = 2,
    'A visitor must see the published calls';
  assert not exists (select 1 from public.tournament_calls where status = 'draft'),
    'A visitor must never see a draft';
  begin
    insert into public.tournament_calls(name) values ('Calls Test Anon');
    raise exception 'A visitor must not create a call';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.tournament_calls set status = 'cancelled'
    where id = '81560000-0000-4000-8000-000000000002';
    raise exception 'A visitor must not change a call';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Sporting management and communications read what a visitor reads, and write
-- nothing: a call is structural, like a season.
set local role authenticated;
set local request.jwt.claims = '{"sub":"81560000-0000-4000-8000-0000000000a2","email":"calls-sport@example.test"}';

do $$
declare
  changed integer;
begin
  assert not exists (select 1 from public.tournament_calls where status = 'draft'),
    'Sporting management must not see a draft';
  begin
    insert into public.tournament_calls(name) values ('Calls Test Sport');
    raise exception 'Sporting management must not create a call';
  exception when insufficient_privilege then null;
  end;
  update public.tournament_calls set status = 'cancelled'
  where id = '81560000-0000-4000-8000-000000000002';
  get diagnostics changed = row_count;
  assert changed = 0, 'Sporting management must not change a call';
end;
$$;

set local request.jwt.claims = '{"sub":"81560000-0000-4000-8000-0000000000a3","email":"calls-comms@example.test"}';

do $$
declare
  changed integer;
begin
  assert not exists (select 1 from public.tournament_calls where status = 'draft'),
    'Communications must not see a draft';
  begin
    insert into public.tournament_calls(name) values ('Calls Test Comms');
    raise exception 'Communications must not create a call';
  exception when insufficient_privilege then null;
  end;
  update public.tournament_calls set name = 'Calls Test Renamed'
  where id = '81560000-0000-4000-8000-000000000002';
  get diagnostics changed = row_count;
  assert changed = 0, 'Communications must not change a call';
end;
$$;

-- The general administrator creates, publishes and cancels, and the table still
-- refuses a row the public site could not render.
set local request.jwt.claims = '{"sub":"81560000-0000-4000-8000-0000000000a1","email":"calls-general@example.test"}';

do $$
declare
  created uuid;
  changed integer;
begin
  assert exists (
    select 1 from public.tournament_calls where id = '81560000-0000-4000-8000-000000000001'
  ), 'The general administrator must see the drafts';

  insert into public.tournament_calls(name, starts_on, venue_note)
  values ('Calls Test Created', '2027-04-03', 'Pista de la escuela')
  returning id into created;
  assert (select status from public.tournament_calls where id = created) = 'draft',
    'A new call starts as a draft';

  update public.tournament_calls set status = 'open' where id = created;
  get diagnostics changed = row_count;
  assert changed = 1, 'The general administrator must publish a call';

  update public.tournament_calls set status = 'cancelled' where id = created;
  get diagnostics changed = row_count;
  assert changed = 1, 'The general administrator must cancel a call';
  assert (select status from public.tournament_calls where id = created) = 'cancelled';

  begin
    insert into public.tournament_calls(name) values ('   ');
    raise exception 'A call needs a name';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_calls(name, venue) values ('Calls Test Venue', 'andorra');
    raise exception 'A venue is Bahia or Poli, anything else goes in the note';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_calls(name, status) values ('Calls Test Status', 'published');
    raise exception 'A status outside the six is refused';
  exception when check_violation then null;
  end;
  begin
    update public.tournament_calls set competition_key = 'milkshake' where id = created;
    raise exception 'A competition must exist';
  exception when foreign_key_violation then null;
  end;
  begin
    delete from public.tournament_calls where id = created;
    raise exception 'A call is cancelled, never deleted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

rollback;
