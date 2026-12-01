begin;

insert into auth.users(id, email) values
  ('81530000-0000-4000-8000-000000000001','position-player@example.test');

set local role authenticated;
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000001","email":"position-player@example.test"}';

do $$
begin
  begin
    perform public.save_player_registration('81530000-0000-4000-8000-000000000001',
      'position-test','Position Test Player','TEST00001','2000-01-01','+54 2901 555998','Delantero','intermedio','beer',false,
      false,false,'player',false);
    raise exception 'Registration must reject a position outside the four options';
  exception when check_violation then null;
  end;
  begin
    perform public.save_player_registration('81530000-0000-4000-8000-000000000001',
      'position-test','Position Test Player','TEST00001','2000-01-01','+54 2901 555998','arquero,defensa,ala','intermedio','beer',false,
      false,false,'player',false);
    raise exception 'Registration must reject more than two positions';
  exception when check_violation then null;
  end;
  begin
    perform public.save_player_registration('81530000-0000-4000-8000-000000000001',
      'position-test','Position Test Player','TEST00001','2000-01-01','+54 2901 555998',' , ','intermedio','beer',false,
      false,false,'player',false);
    raise exception 'Registration must require at least one position';
  exception when not_null_violation then null;
  end;
  perform public.save_player_registration('81530000-0000-4000-8000-000000000001',
    'position-test','Position Test Player','TEST00001','2000-01-01','+54 2901 555998',' Center,arquero,center ','intermedio','beer',false,
      false,false,'player',false);
end;
$$;

reset role;
do $$
begin
  assert (select position from private.player_registration
    where user_id = '81530000-0000-4000-8000-000000000001') = 'arquero,center',
    'Positions are stored once each, in display order';
end;
$$;
rollback;
