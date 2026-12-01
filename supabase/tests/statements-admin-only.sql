-- Membership statements are readable by the general administrator only.
-- Run after seed and migrations. No fixtures persist.
begin;
insert into auth.users (id, email) values
  ('51000000-0000-4000-8000-000000000001', 'statements-player@example.test'),
  ('51000000-0000-4000-8000-000000000002', 'statements-sport@example.test'),
  ('51000000-0000-4000-8000-000000000003', 'statements-comms@example.test'),
  ('51000000-0000-4000-8000-000000000004', 'statements-admin@example.test');
insert into public.admins (email, role) values
  ('statements-sport@example.test', 'sporting_management'),
  ('statements-comms@example.test', 'communications'),
  ('statements-admin@example.test', 'general_administrator');
insert into public.players (id, full_name)
values ('61000000-0000-4000-8000-000000000001', 'Statements Linked Player');
insert into public.player_accounts (user_id, username, full_name, player_id)
values ('51000000-0000-4000-8000-000000000001', 'statements-player', 'Statements Linked Player',
        '61000000-0000-4000-8000-000000000001');
-- A row shared with the player under the old rule: the retired column must grant nothing.
insert into public.membership_statements
  (id, season_year, competition_key, source_row, source_name, payments_cents, balance_cents, player_id, visible_to)
values ('71000000-0000-4000-8000-000000000001', 2026, 'beer', 999995, 'Statements Linked Player',
        array[300000], 150000, '61000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000001');

do $$
begin
  assert to_regprocedure('public.assign_membership_statement(uuid,uuid,uuid)') is null,
    'The assignment must no longer accept a reader';
  assert to_regprocedure('private.assign_membership_statement(uuid,uuid,uuid)') is null,
    'The private assignment must no longer accept a reader';
  assert not exists (
    select 1 from pg_policy
    where polrelid = 'public.membership_statements'::regclass
      and pg_get_expr(polqual, polrelid) !~ '^\(?\s*SELECT private\.can_manage_league\(\) AS can_manage_league\)?$'
  ), 'Every policy on membership_statements must be the general administrator check alone';
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"51000000-0000-4000-8000-000000000001","email":"statements-player@example.test"}';
do $$
begin
  assert (select count(*) from public.membership_statements) = 0, 'A player must not read any statement';
  begin
    perform public.export_member_directory();
    raise exception 'A player must not export statements';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.membership_editor('71000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001');
    raise exception 'A player must not open the membership editor';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.assign_membership_statement('71000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001');
    raise exception 'A player must not assign statements';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"51000000-0000-4000-8000-000000000002","email":"statements-sport@example.test"}';
do $$
begin
  assert (select count(*) from public.membership_statements) = 0, 'Sporting management must not read statements';
  begin
    perform public.export_member_directory();
    raise exception 'Sporting management must not export statements';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"51000000-0000-4000-8000-000000000003","email":"statements-comms@example.test"}';
do $$
begin
  assert (select count(*) from public.membership_statements) = 0, 'Communications must not read statements';
  begin
    perform public.export_member_directory();
    raise exception 'Communications must not export statements';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"51000000-0000-4000-8000-000000000004","email":"statements-admin@example.test"}';
select public.assign_membership_statement('71000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001');
do $$
begin
  assert (select balance_cents from public.membership_statements
          where id = '71000000-0000-4000-8000-000000000001') = 150000, 'The general administrator still reads statements';
  assert (select balance_cents from public.export_member_directory()
          where statement_id = '71000000-0000-4000-8000-000000000001') = 150000, 'The directory export still carries statements';
  assert (select count(*) from public.membership_editor('71000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001')) = 1;
end $$;
rollback;
