-- The league decided that players do not see their membership statement at all.
-- Only the general administrator reads statements, through the table, the
-- directory export and the membership editor, which already check that role.

drop policy membership_statements_read on public.membership_statements;
create policy membership_statements_read on public.membership_statements for select to authenticated
using ((select private.can_manage_league()));

-- The assignment no longer names a reader.
drop function public.assign_membership_statement(uuid, uuid, uuid);
drop function private.assign_membership_statement(uuid, uuid, uuid);

create function private.assign_membership_statement(p_statement_id uuid, p_player_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(private.can_manage_league(), false) then
    raise exception 'League administration is required' using errcode = '42501';
  end if;
  update public.membership_statements set player_id = p_player_id where id = p_statement_id;
  if not found then
    raise exception 'Membership statement not found' using errcode = '22023';
  end if;
end;
$$;

create function public.assign_membership_statement(p_statement_id uuid, p_player_id uuid default null)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.assign_membership_statement(p_statement_id, p_player_id);
$$;

revoke execute on function private.assign_membership_statement(uuid, uuid),
  public.assign_membership_statement(uuid, uuid) from public, anon, authenticated;
grant execute on function private.assign_membership_statement(uuid, uuid),
  public.assign_membership_statement(uuid, uuid) to authenticated;

-- Relinking an account no longer has access to withdraw.
drop trigger player_account_membership_access on public.player_accounts;
drop function private.clear_membership_access_on_relink();

-- visible_to is retired: nothing reads it and every value is cleared. It is kept,
-- not dropped, so a data loader that still writes it does not fail; drop it once
-- none does.
drop index public.membership_statements_viewer_idx;
update public.membership_statements set visible_to = null where visible_to is not null;
comment on column public.membership_statements.visible_to is
  'Retired 2026-12-01: no policy or function reads it. Statements are readable by the general administrator only.';
