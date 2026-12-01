begin;

insert into auth.users(id, email) values
  ('81540000-0000-4000-8000-000000000001','role-player@example.test'),
  ('81540000-0000-4000-8000-000000000002','role-substitute@example.test'),
  ('81540000-0000-4000-8000-000000000003','role-admin@example.test'),
  ('81540000-0000-4000-8000-000000000004','role-legacy@example.test');
insert into public.admins(email, role) values ('role-admin@example.test','general_administrator');
-- Registered before the question existed: no role, so the export leaves the answers blank.
insert into public.player_accounts(user_id, username, full_name)
values ('81540000-0000-4000-8000-000000000004','role-legacy','Role Legacy Player');
insert into private.player_registration(user_id, document, birth_date, phone, position, sport_level, declared_tournament, declared_member)
values ('81540000-0000-4000-8000-000000000004','TEST00004','2000-01-01','+54 2901 555995','defensa','intermedio','beer',false);

set local role authenticated;
set local request.jwt.claims = '{"sub":"81540000-0000-4000-8000-000000000001","email":"role-player@example.test"}';

do $$
begin
  begin
    perform public.save_player_registration('81540000-0000-4000-8000-000000000001',
      'role-player','Role Test Player','TEST00002','2000-01-01','+54 2901 555997','defensa','intermedio','beer',false,
      false, false, null, false);
    raise exception 'Registration must require a role';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.save_player_registration('81540000-0000-4000-8000-000000000001',
      'role-player','Role Test Player','TEST00002','2000-01-01','+54 2901 555997','defensa','intermedio','beer',false,
      false, false, 'goalie', false);
    raise exception 'Registration must reject a role outside player and substitute';
  exception when invalid_parameter_value then null;
  end;
  perform public.save_player_registration('81540000-0000-4000-8000-000000000001',
    'role-player','Role Test Player','TEST00002','2000-01-01','+54 2901 555997','defensa','intermedio','beer',false,
    true, true, ' Player ', true);
end;
$$;

set local request.jwt.claims = '{"sub":"81540000-0000-4000-8000-000000000002","email":"role-substitute@example.test"}';
do $$
begin
  begin
    perform public.save_player_registration('81540000-0000-4000-8000-000000000002',
      'role-substitute','Role Test Substitute','TEST00003','2000-01-01','+54 2901 555996','ala','avanzado','wubl',false,
      false, false, 'substitute', true);
    raise exception 'A substitute cannot also ask to be a substitute when the team is full';
  exception when check_violation then null;
  end;
  perform public.save_player_registration('81540000-0000-4000-8000-000000000002',
    'role-substitute','Role Test Substitute','TEST00003','2000-01-01','+54 2901 555996','ala','avanzado','wubl',false,
    false, true, 'substitute', false);
end;
$$;

reset role;
do $$
begin
  assert (select wants_referee and wants_table and registration_role = 'player' and substitute_if_full
    from private.player_registration where user_id = '81540000-0000-4000-8000-000000000001'),
    'Both checkboxes, the role and the fallback are stored for a player';
  assert (select not wants_referee and wants_table and registration_role = 'substitute' and not substitute_if_full
    from private.player_registration where user_id = '81540000-0000-4000-8000-000000000002'),
    'A substitute is stored with only the checkbox it ticked';
end;
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"81540000-0000-4000-8000-000000000003","email":"role-admin@example.test"}';
do $$
begin
  assert (select wants_referee and wants_table and registration_role = 'player' and substitute_if_full
    from public.export_member_directory() where username = 'role-player'),
    'The general administrator exports the declared roles';
  assert (select registration_role = 'substitute' and wants_table and not wants_referee
    from public.export_member_directory() where username = 'role-substitute');
  assert (select registration_role is null and substitute_if_full is null and wants_referee is null and wants_table is null
    from public.export_member_directory() where username = 'role-legacy'),
    'An answer nobody gave is exported blank, not as No';
end;
$$;
rollback;
