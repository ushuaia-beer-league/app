-- Avatars: the league's catalogue and each account's own photo.
--
-- Run against a disposable database: everything happens inside one transaction
-- that rolls back. Users:
--   01 communications, 02 sporting management, 03 the owner of the photo,
--   04 another player, 05 a signed-in person with no player account.
begin;

insert into auth.users(id, email) values
  ('81530000-0000-4000-8000-000000000001','avatar-comms@example.test'),
  ('81530000-0000-4000-8000-000000000002','avatar-sport@example.test'),
  ('81530000-0000-4000-8000-000000000003','avatar-owner@example.test'),
  ('81530000-0000-4000-8000-000000000004','avatar-other@example.test'),
  ('81530000-0000-4000-8000-000000000005','avatar-nobody@example.test');
insert into public.admins(email, role) values
  ('avatar-comms@example.test','communications'),
  ('avatar-sport@example.test','sporting_management');
insert into public.player_accounts(user_id, username, full_name) values
  ('81530000-0000-4000-8000-000000000003','avatar-owner','Avatar Owner'),
  ('81530000-0000-4000-8000-000000000004','avatar-other','Avatar Other');

do $$
begin
  assert exists (
    select 1 from storage.buckets
    where id = 'avatar-photos' and not coalesce(public, false)
      and file_size_limit <= 262144 and allowed_mime_types = array['image/jpeg']
  ), 'Own photos need a private, small, JPEG-only bucket';
  assert exists (select 1 from storage.buckets where id = 'media' and public),
    'Catalogue images live in the public media bucket';
end;
$$;

set local role authenticated;

-- Sporting management does not manage the catalogue.
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000002","email":"avatar-sport@example.test"}';
do $$
begin
  begin
    insert into public.avatars(name, image_path) values ('Sport try', 'avatars/probe-sport.png');
    raise exception 'Sporting management must not add catalogue avatars';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- Communications does.
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000001","email":"avatar-comms@example.test"}';
insert into public.avatars(id, name, image_path, display_order) values
  ('81530000-0000-4000-8000-0000000000a1','Palo de hockey','avatars/probe-stick.png',1),
  ('81530000-0000-4000-8000-0000000000a2','Tejo','avatars/probe-puck.png',2),
  ('81530000-0000-4000-8000-0000000000a3','Cerveza','avatars/probe-beer.png',3);
update public.avatars set active = false where id = '81530000-0000-4000-8000-0000000000a2';
update public.avatars set display_order = 4 where id = '81530000-0000-4000-8000-0000000000a3';
do $$
begin
  assert (select count(*) from public.avatars where image_path like 'avatars/probe-%') = 3,
    'Communications must see inactive avatars to reactivate them';
  begin
    insert into public.avatars(name, image_path) values ('   ', 'avatars/probe-blank.png');
    raise exception 'A catalogue avatar needs a name';
  exception when check_violation then null;
  end;
end;
$$;

set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000002","email":"avatar-sport@example.test"}';
do $$
declare changed integer;
begin
  update public.avatars set name = 'Renamed' where id = '81530000-0000-4000-8000-0000000000a1';
  get diagnostics changed = row_count;
  assert changed = 0, 'Sporting management must not rename catalogue avatars';
  delete from public.avatars where id = '81530000-0000-4000-8000-0000000000a1';
  get diagnostics changed = row_count;
  assert changed = 0, 'Sporting management must not delete catalogue avatars';
end;
$$;

-- The owner picks from the catalogue, only what is active and real.
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000003","email":"avatar-owner@example.test"}';
do $$
begin
  assert (select count(*) from public.avatars where image_path like 'avatars/probe-%') = 2,
    'A player sees active avatars only';
  begin
    perform public.set_my_avatar('81530000-0000-4000-8000-0000000000a2');
    raise exception 'An inactive avatar must be refused';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.set_my_avatar('81530000-0000-4000-8000-0000000000ff');
    raise exception 'An unknown avatar must be refused';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.set_my_avatar('81530000-0000-4000-8000-0000000000a1', true);
    raise exception 'A catalogue avatar and an own photo at once must be refused';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.set_my_avatar(null, true);
    raise exception 'An own photo that was never uploaded must be refused';
  exception when invalid_parameter_value then null;
  end;
  begin
    insert into public.account_avatars(user_id, avatar_id)
    values ('81530000-0000-4000-8000-000000000004', '81530000-0000-4000-8000-0000000000a1');
    raise exception 'Nobody writes a choice directly, least of all for another account';
  exception when insufficient_privilege then null;
  end;

  perform public.set_my_avatar('81530000-0000-4000-8000-0000000000a1');
  assert (select avatar_id from public.account_avatars
          where user_id = '81530000-0000-4000-8000-000000000003') = '81530000-0000-4000-8000-0000000000a1',
    'The owner can choose an active catalogue avatar';
end;
$$;

-- The owner uploads into their own folder and nowhere else.
insert into storage.objects(bucket_id, name, owner_id)
values ('avatar-photos', '81530000-0000-4000-8000-000000000003/avatar.jpg', '81530000-0000-4000-8000-000000000003');
do $$
begin
  begin
    insert into storage.objects(bucket_id, name)
    values ('avatar-photos', '81530000-0000-4000-8000-000000000004/avatar.jpg');
    raise exception 'A player must not upload into another account''s folder';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects(bucket_id, name)
    values ('avatar-photos', '81530000-0000-4000-8000-000000000003/second.jpg');
    raise exception 'A player keeps one photo, at one path';
  exception when insufficient_privilege then null;
  end;

  perform public.set_my_avatar(null, true);
  assert (select photo_path from public.account_avatars
          where user_id = '81530000-0000-4000-8000-000000000003') = '81530000-0000-4000-8000-000000000003/avatar.jpg',
    'The owner can switch to the photo they uploaded';
  assert (select avatar_id is null from public.account_avatars
          where user_id = '81530000-0000-4000-8000-000000000003'),
    'Choosing the photo drops the catalogue avatar';
  assert (select count(*) from storage.objects where bucket_id = 'avatar-photos' and name like '81530000-%') = 1,
    'The owner reads their own photo';
end;
$$;

-- Another player sees neither the photo nor the choice, and cannot touch them.
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000004","email":"avatar-other@example.test"}';
do $$
declare changed integer;
begin
  assert (select count(*) from storage.objects where bucket_id = 'avatar-photos' and name like '81530000-%') = 0,
    'Another player must not read someone else''s photo';
  assert (select count(*) from public.account_avatars
          where user_id = '81530000-0000-4000-8000-000000000003') = 0,
    'Another player must not read someone else''s choice';
  update storage.objects set metadata = '{}'::jsonb where bucket_id = 'avatar-photos' and name like '81530000-%';
  get diagnostics changed = row_count;
  assert changed = 0, 'Another player must not overwrite someone else''s photo';
  perform public.set_my_avatar('81530000-0000-4000-8000-0000000000a3');
end;
$$;

-- Communications runs the catalogue, not the players' photos.
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000001","email":"avatar-comms@example.test"}';
do $$
begin
  assert (select count(*) from storage.objects where bucket_id = 'avatar-photos' and name like '81530000-%') = 0,
    'Communications must not read players'' photos';
  begin
    delete from public.avatars where id = '81530000-0000-4000-8000-0000000000a3';
    raise exception 'An avatar somebody chose must be deactivated, not deleted';
  exception when foreign_key_violation then null;
  end;
  delete from public.avatars where id = '81530000-0000-4000-8000-0000000000a2';
  assert not exists (select 1 from public.avatars where id = '81530000-0000-4000-8000-0000000000a2'),
    'Communications can delete an avatar nobody uses';
end;
$$;

-- Sporting management sees accounts, so it sees their avatars.
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000002","email":"avatar-sport@example.test"}';
do $$
begin
  assert (select count(*) from storage.objects where bucket_id = 'avatar-photos' and name like '81530000-%') = 1,
    'Sporting management reads the photos of the accounts it links';
  assert (select count(*) from public.account_avatars
          where user_id in ('81530000-0000-4000-8000-000000000003', '81530000-0000-4000-8000-000000000004')) = 2,
    'Sporting management reads every account''s choice';
end;
$$;

-- Somebody signed in without a player account has nothing to decorate.
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000005","email":"avatar-nobody@example.test"}';
do $$
begin
  begin
    perform public.set_my_avatar('81530000-0000-4000-8000-0000000000a1');
    raise exception 'An avatar needs a player account';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into storage.objects(bucket_id, name)
    values ('avatar-photos', '81530000-0000-4000-8000-000000000005/avatar.jpg');
    raise exception 'A photo upload needs a player account';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- A visitor sees the active catalogue and nothing personal.
set local role anon;
set local request.jwt.claims = '{}';
do $$
begin
  assert (select count(*) from public.avatars where image_path like 'avatars/probe-%') = 2,
    'A visitor sees active avatars only';
  assert (select count(*) from storage.objects where bucket_id = 'avatar-photos' and name like '81530000-%') = 0,
    'A visitor must not read anyone''s photo';
  begin
    perform 1 from public.account_avatars;
    raise exception 'A visitor must not read account avatars';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- The owner removes their avatar.
set local role authenticated;
set local request.jwt.claims = '{"sub":"81530000-0000-4000-8000-000000000003","email":"avatar-owner@example.test"}';
do $$
begin
  perform public.set_my_avatar();
  assert not exists (select 1 from public.account_avatars
                     where user_id = '81530000-0000-4000-8000-000000000003'),
    'The owner can clear their avatar';
end;
$$;

rollback;
