-- Who may read and write a tournament's structure, its quotas and its templates.
--
-- A call now carries its size, its teams, its goalkeeper allowance, its gender
-- condition and its deposit. The quota rules (by category and by position) and
-- the reusable templates are the league's working material, not an
-- announcement: nobody outside administration reads them, sporting management
-- reads the quotas of the calls it can already see, and only the general
-- administrator writes any of it or launches a call from a template.
--
-- Runs inside a transaction that is rolled back, like the other probes:
--
--   psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 -f supabase/tests/tournament-structure.sql
begin;

insert into public.admins(email, role) values
  ('structure-general@example.test', 'general_administrator'),
  ('structure-sport@example.test', 'sporting_management'),
  ('structure-comms@example.test', 'communications');

insert into public.tournament_templates(
  id, name, competition_key, total_players, team_count,
  substitute_goalkeepers_per_team, gender, deposit_cents, total_fee_cents
) values (
  '81570000-0000-4000-8000-000000000001', 'Structure Test Template', 'beer', 48, 4,
  1, 'mixed', 1500000, 6000000
);

insert into public.tournament_calls(id, name, status, total_players, gender, deposit_cents) values
  ('81570000-0000-4000-8000-000000000011', 'Structure Test Draft', 'draft', 40, 'women', 1000000),
  ('81570000-0000-4000-8000-000000000012', 'Structure Test Open', 'open', 48, 'mixed', 1500000);

insert into public.tournament_quota_rules(
  id, template_id, call_id, dimension, match_value, min_count, max_count, sort_order
) values
  ('81570000-0000-4000-8000-000000000021', '81570000-0000-4000-8000-000000000001', null,
    'category', '1', 8, 12, 0),
  ('81570000-0000-4000-8000-000000000022', '81570000-0000-4000-8000-000000000001', null,
    'position', 'defensa', null, 16, 1),
  ('81570000-0000-4000-8000-000000000023', null, '81570000-0000-4000-8000-000000000011',
    'category', '2', 4, null, 0),
  ('81570000-0000-4000-8000-000000000024', null, '81570000-0000-4000-8000-000000000012',
    'position', 'center', 4, 8, 0);

-- A visitor reads the published conditions and nothing of the working material.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

do $$
begin
  assert (
    select gender = 'mixed' and total_players = 48 and deposit_cents = 1500000
    from public.tournament_calls where id = '81570000-0000-4000-8000-000000000012'
  ), 'A visitor must read the gender, the size and the deposit of a published call';
  begin
    perform 1 from public.tournament_quota_rules;
    raise exception 'A visitor must not read the quotas';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.tournament_templates;
    raise exception 'A visitor must not read the templates';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.launch_tournament_call('81570000-0000-4000-8000-000000000001');
    raise exception 'A visitor must not launch a call';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- A signed-in player is not an administrator: no quotas, no templates.
set local role authenticated;
set local request.jwt.claims = '{"sub":"81570000-0000-4000-8000-0000000000b1","email":"structure-player@example.test"}';

do $$
begin
  assert not exists (select 1 from public.tournament_quota_rules),
    'A player must not read the quotas';
  assert not exists (select 1 from public.tournament_templates),
    'A player must not read the templates';
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
    values ('81570000-0000-4000-8000-000000000012', 'category', '3', 1);
    raise exception 'A player must not write a quota';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.launch_tournament_call('81570000-0000-4000-8000-000000000001');
    raise exception 'A player must not launch a call';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Communications announces things; the quotas are not among them.
set local request.jwt.claims = '{"sub":"81570000-0000-4000-8000-0000000000a3","email":"structure-comms@example.test"}';

do $$
declare
  changed integer;
begin
  assert not exists (select 1 from public.tournament_quota_rules),
    'Communications must not read the quotas';
  assert not exists (select 1 from public.tournament_templates),
    'Communications must not read the templates';
  begin
    insert into public.tournament_templates(name) values ('Structure Test Comms');
    raise exception 'Communications must not create a template';
  exception when insufficient_privilege then null;
  end;
  update public.tournament_quota_rules set max_count = 99
  where id = '81570000-0000-4000-8000-000000000024';
  get diagnostics changed = row_count;
  assert changed = 0, 'Communications must not change a quota';
end;
$$;

-- Sporting management reads the quotas of the calls it can see, and writes none.
set local request.jwt.claims = '{"sub":"81570000-0000-4000-8000-0000000000a2","email":"structure-sport@example.test"}';

do $$
declare
  changed integer;
begin
  assert (select count(*) from public.tournament_quota_rules) = 1,
    'Sporting management must read the quotas of the published call, and only those';
  assert exists (
    select 1 from public.tournament_quota_rules where id = '81570000-0000-4000-8000-000000000024'
  ), 'Sporting management must read a published call''s quota';
  assert not exists (select 1 from public.tournament_templates),
    'Sporting management must not read the templates';
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
    values ('81570000-0000-4000-8000-000000000012', 'category', '3', 1);
    raise exception 'Sporting management must not create a quota';
  exception when insufficient_privilege then null;
  end;
  update public.tournament_quota_rules set max_count = 99
  where id = '81570000-0000-4000-8000-000000000024';
  get diagnostics changed = row_count;
  assert changed = 0, 'Sporting management must not change a quota';
  delete from public.tournament_quota_rules where id = '81570000-0000-4000-8000-000000000024';
  get diagnostics changed = row_count;
  assert changed = 0, 'Sporting management must not remove a quota';
  begin
    perform public.launch_tournament_call('81570000-0000-4000-8000-000000000001');
    raise exception 'Sporting management must not launch a call';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- The general administrator writes all of it, and the tables still refuse a
-- rule or a condition nobody could apply.
set local request.jwt.claims = '{"sub":"81570000-0000-4000-8000-0000000000a1","email":"structure-general@example.test"}';

do $$
declare
  launched uuid;
  created uuid;
  changed integer;
begin
  assert (select count(*) from public.tournament_quota_rules where id::text like '81570000-%') = 4,
    'The general administrator must read every quota';

  -- A slice-1 call, with none of the new columns, is still a valid row.
  insert into public.tournament_calls(name) values ('Structure Test Plain') returning id into created;
  assert (
    select gender is null and total_players is null and substitute_goalkeepers_per_team = 1
    from public.tournament_calls where id = created
  ), 'A call without structure keeps its gaps and allows one substitute goalkeeper per team';

  begin
    update public.tournament_calls set gender = 'men' where id = created;
    raise exception 'The gender condition is mixed or women';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_templates(name, gender) values ('Structure Test Gender', 'male');
    raise exception 'A template''s gender condition is mixed or women';
  exception when check_violation then null;
  end;
  begin
    update public.tournament_calls set total_players = 0 where id = created;
    raise exception 'A tournament has at least one player';
  exception when check_violation then null;
  end;
  begin
    update public.tournament_calls set team_count = 0 where id = created;
    raise exception 'A tournament has at least one team';
  exception when check_violation then null;
  end;
  begin
    update public.tournament_calls set deposit_cents = 0 where id = created;
    raise exception 'A deposit is a positive amount or none';
  exception when check_violation then null;
  end;
  begin
    update public.tournament_calls set total_fee_cents = -100 where id = created;
    raise exception 'A fee is a positive amount or none';
  exception when check_violation then null;
  end;
  begin
    update public.tournament_calls set substitute_goalkeepers_per_team = -1 where id = created;
    raise exception 'Substitute goalkeepers are none or more';
  exception when check_violation then null;
  end;
  update public.tournament_calls set substitute_goalkeepers_per_team = 0 where id = created;
  get diagnostics changed = row_count;
  assert changed = 1, 'No substitute goalkeeper at all is a legal choice';

  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count, max_count)
    values (created, 'category', '1', 5, 4);
    raise exception 'A minimum above the maximum is refused';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(template_id, call_id, dimension, match_value, min_count)
    values ('81570000-0000-4000-8000-000000000001', created, 'category', '1', 1);
    raise exception 'A rule belongs to a template or to a call, not both';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(dimension, match_value, min_count)
    values ('category', '1', 1);
    raise exception 'A rule belongs to a template or to a call';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value)
    values (created, 'category', '1');
    raise exception 'A rule with no minimum and no maximum says nothing';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
    values (created, 'category', '1', 0);
    raise exception 'A minimum is a positive count';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, max_count)
    values (created, 'category', '1', 0);
    raise exception 'A maximum is a positive count';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
    values (created, 'position', 'delantero', 1);
    raise exception 'A position is arquero, defensa, ala or center';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
    values (created, 'category', '', 1);
    raise exception 'A category rule names a category';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
    values (created, 'category', '0', 1);
    raise exception 'A category is a whole number above zero';
  exception when check_violation then null;
  end;
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
    values (created, 'level', 'avanzado', 1);
    raise exception 'A rule is by category or by position';
  exception when check_violation then null;
  end;
  insert into public.tournament_quota_rules(call_id, dimension, match_value, min_count)
  values (created, 'category', '3', 2);
  begin
    insert into public.tournament_quota_rules(call_id, dimension, match_value, max_count)
    values (created, 'category', '3', 6);
    raise exception 'One call has one rule per category';
  exception when unique_violation then null;
  end;

  -- Launching copies the structure and the rules into a new draft.
  launched := public.launch_tournament_call('81570000-0000-4000-8000-000000000001');
  assert (
    select name = 'Structure Test Template' and status = 'draft' and competition_key = 'beer'
      and total_players = 48 and team_count = 4 and substitute_goalkeepers_per_team = 1
      and gender = 'mixed' and deposit_cents = 1500000 and total_fee_cents = 6000000
    from public.tournament_calls where id = launched
  ), 'A launched call is a draft carrying the template''s structure';
  assert (
    select count(*) from public.tournament_quota_rules
    where call_id = launched and template_id is null
  ) = 2, 'A launched call carries a copy of each template rule';
  assert exists (
    select 1 from public.tournament_quota_rules
    where call_id = launched and dimension = 'category' and match_value = '1'
      and min_count = 8 and max_count = 12
  ), 'A copied rule keeps its bounds';

  -- Later edits to the template never reach the call.
  update public.tournament_templates
  set total_players = 60, gender = 'women', deposit_cents = 2000000
  where id = '81570000-0000-4000-8000-000000000001';
  update public.tournament_quota_rules set min_count = 10
  where id = '81570000-0000-4000-8000-000000000021';
  delete from public.tournament_quota_rules where id = '81570000-0000-4000-8000-000000000022';
  insert into public.tournament_quota_rules(template_id, dimension, match_value, max_count)
  values ('81570000-0000-4000-8000-000000000001', 'position', 'ala', 12);
  assert (
    select total_players = 48 and gender = 'mixed' and deposit_cents = 1500000
    from public.tournament_calls where id = launched
  ), 'A template edit must not change a launched call';
  assert (
    select count(*) from public.tournament_quota_rules where call_id = launched
  ) = 2, 'A template rule added or removed later must not change a launched call';
  assert exists (
    select 1 from public.tournament_quota_rules
    where call_id = launched and dimension = 'category' and match_value = '1' and min_count = 8
  ), 'A template rule edited later must not change a launched call';

  -- A template can go; the calls launched from it keep their copies.
  delete from public.tournament_templates where id = '81570000-0000-4000-8000-000000000001';
  get diagnostics changed = row_count;
  assert changed = 1, 'The general administrator may remove a template';
  assert not exists (
    select 1 from public.tournament_quota_rules
    where template_id = '81570000-0000-4000-8000-000000000001'
  ), 'A removed template takes its own rules with it';
  assert (select count(*) from public.tournament_quota_rules where call_id = launched) = 2,
    'A removed template leaves the launched call''s rules alone';

  begin
    perform public.launch_tournament_call('81570000-0000-4000-8000-000000000001');
    raise exception 'Launching from a template that does not exist is refused';
  exception when no_data_found then null;
  end;

  update public.tournament_quota_rules set max_count = 10
  where id = '81570000-0000-4000-8000-000000000024';
  get diagnostics changed = row_count;
  assert changed = 1, 'The general administrator may change a call''s quota';
  delete from public.tournament_quota_rules where id = '81570000-0000-4000-8000-000000000024';
  get diagnostics changed = row_count;
  assert changed = 1, 'The general administrator may remove a call''s quota';
end;
$$;

rollback;
