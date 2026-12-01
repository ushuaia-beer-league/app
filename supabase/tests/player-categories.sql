begin;

insert into auth.users(id, email) values
  ('81520000-0000-4000-8000-000000000001','category-organizer@example.test'),
  ('81520000-0000-4000-8000-000000000002','category-player@example.test');
insert into public.admins(email, role) values ('category-organizer@example.test','sporting_management');
insert into public.players(id, full_name) values ('81520000-0000-4000-8000-000000000003','Category Test Player');

set local role authenticated;
set local request.jwt.claims = '{"sub":"81520000-0000-4000-8000-000000000002","email":"category-player@example.test"}';

do $$
begin
  begin
    perform public.list_player_segments();
    raise exception 'A player must not be able to see numeric categories';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_player_category('81520000-0000-4000-8000-000000000003', 2);
    raise exception 'A player must not assign numeric categories';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_player_registration('81520000-0000-4000-8000-000000000002',
      'category-test','Category Test Player','TEST00000','2000-01-01','+54 2901 555999','defensa','invented','beer',false,
      false,false,'player',false);
    raise exception 'Registration must reject arbitrary levels';
  exception when check_violation then null;
  end;
  perform public.save_player_registration('81520000-0000-4000-8000-000000000002',
    'category-test','Category Test Player','TEST00000','2000-01-01','+54 2901 555999','Arquero, defensa',' Principiante ','beer',false,
      false,false,'player',false);
end;
$$;

set local request.jwt.claims = '{"sub":"81520000-0000-4000-8000-000000000001","email":"category-organizer@example.test"}';
select public.review_player_link('link','81520000-0000-4000-8000-000000000002','81520000-0000-4000-8000-000000000003');
select public.save_player_category('81520000-0000-4000-8000-000000000003', 2);

do $$
begin
  assert (select category from public.list_player_segments() where player_id = '81520000-0000-4000-8000-000000000003') = 2;
  assert (select sport_level from public.list_player_segments() where player_id = '81520000-0000-4000-8000-000000000003') = 'principiante';
  begin
    perform public.save_player_category('81520000-0000-4000-8000-000000000003', 0);
    raise exception 'Zero is not a valid category';
  exception when check_violation then null;
  end;
  perform public.save_player_category('81520000-0000-4000-8000-000000000003');
  assert (select category is null from public.list_player_segments() where player_id = '81520000-0000-4000-8000-000000000003');
end;
$$;
rollback;
