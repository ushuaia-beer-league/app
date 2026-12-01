begin;
insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000010', 'directory-player@example.test'),
  ('10000000-0000-4000-8000-000000000011', 'directory-admin@example.test'),
  ('10000000-0000-4000-8000-000000000012', 'directory-sport@example.test');
insert into public.admins (email, role) values
  ('directory-admin@example.test', 'general_administrator'),
  ('directory-sport@example.test', 'sporting_management');
insert into public.players (id, full_name)
values ('20000000-0000-4000-8000-000000000010', 'Directory Linked Player'),
       ('20000000-0000-4000-8000-000000000011', 'Directory Member Without Account');
insert into public.membership_statements (id, season_year, competition_key, source_row, source_name, payments_cents, balance_cents, player_id)
values ('30000000-0000-4000-8000-000000000010', 2026, 'beer', 999996, 'Directory Linked Player', array[200000], 100000, '20000000-0000-4000-8000-000000000010');
set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000010","email":"directory-player@example.test"}';

select public.save_player_registration(
  '10000000-0000-4000-8000-000000000010', 'directory-player', 'Directory Test Player',
  '99000000', '2001-02-03', '+54 2901 555111', 'defensa', 'principiante', 'beer', true,
  false, false, 'player', false
);
do $$
begin
  assert public.has_player_registration('10000000-0000-4000-8000-000000000010');
  assert not public.has_player_registration('10000000-0000-4000-8000-000000000011');
  begin
    perform public.export_member_directory();
    raise exception 'Players must not export private data';
  exception when insufficient_privilege then null;
  end;
end $$;

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000012","email":"directory-sport@example.test"}';
do $$
begin
  perform public.export_member_directory();
  raise exception 'Sporting staff must not export private data';
exception when insufficient_privilege then null;
end $$;

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000011","email":"directory-admin@example.test"}';
do $$
begin
  assert (select email from public.export_member_directory() where username = 'directory-player') = 'directory-player@example.test';
  assert (select document from public.export_member_directory() where username = 'directory-player') = '99000000';
  assert (select membership_active from public.export_member_directory() where username = 'directory-player') is false;
  assert (select declared_member from public.export_member_directory() where username = 'directory-player') is true;
end $$;

select public.review_player_link('link', '10000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000010');
select public.save_league_membership('20000000-0000-4000-8000-000000000010', true, 450000);
select public.save_league_membership('20000000-0000-4000-8000-000000000011', true, 500000);
select public.save_membership_payment_details('30000000-0000-4000-8000-000000000010', array['Transferencia'], array[date '2026-10-01'], date '2026-12-01');
do $$
begin
  assert (select membership_active from public.export_member_directory() where username = 'directory-player') is true;
  assert (select fee_cents from public.export_member_directory() where full_name = 'Directory Member Without Account') = 500000;
  assert (select payment_methods[1] from public.export_member_directory() where username = 'directory-player') = 'Transferencia';
  assert (select due_on from public.export_member_directory() where username = 'directory-player') = date '2026-12-01';
  assert (select balance_cents from public.export_member_directory() where username = 'directory-player') = 100000;
end $$;
rollback;
