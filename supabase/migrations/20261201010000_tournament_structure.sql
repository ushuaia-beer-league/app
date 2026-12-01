-- A tournament's structure and conditions, its quotas, and reusable templates.
--
-- The league answered on 30 November 2026 (knowledge base, section 9 item 14):
--
-- - A tournament has a fixed total of players, set per tournament, and the
--   teams are formed from that total. The number of teams is stored too,
--   because it is what decides how many goalkeepers are needed.
-- - One goalkeeper per team, and a team may also have a substitute goalkeeper.
--   The minimum is therefore the number of teams, never stored; what is stored
--   is how many substitute goalkeepers each team may have, one unless the
--   league says otherwise. Zero is a legal answer: "no substitute goalkeepers".
-- - The gender condition is mixed or women's. There is no men's-only option.
-- - The deposit ("seña") is an amount set per tournament, paid to enter; the
--   rest is paid when the tournament starts. Both are stored in cents, like the
--   membership amounts, and both may be unknown. Nothing ties the deposit to
--   the total: the panel warns when the deposit is larger, and refuses nothing.
-- - Quotas are per tournament, by the organizer's numeric category and by
--   position, with a minimum, a maximum or both. Over the quota nobody is
--   rejected: the extra person stays as a substitute or on a waiting list. That
--   is the registration slice's job, so nothing here counts or refuses people.
--
-- Every new column is nullable or has a default, so the calls created before
-- this migration stay valid, and the only checks are the ones a number cannot
-- break without becoming nonsense (more than zero). No range was invented.
--
-- What is public. The calls table is read per table, as before: a visitor reads
-- every column of a published call, and none of the new ones is private. The
-- public site asks for the size, the gender condition and the deposit; the team
-- count, the goalkeeper allowance and the total fee are read by the panel. The
-- quotas are not public at all: they live in their own table with no grant to
-- visitors, because they are the league's working material, not an
-- announcement.
--
-- Templates. A template ("plantilla de torneo para convocatoria") is the same
-- structure kept for reuse, with its own quota rules. Launching a call from a
-- template COPIES the values and the rules into a new draft call, in one
-- transaction, so a later edit to the template never changes a call that was
-- already launched or published.

alter table public.tournament_calls
  add column total_players integer,
  add column team_count integer,
  add column substitute_goalkeepers_per_team integer not null default 1,
  add column gender text,
  add column deposit_cents integer,
  add column total_fee_cents integer,
  add constraint tournament_calls_total_players_positive check (total_players is null or total_players > 0),
  add constraint tournament_calls_team_count_positive check (team_count is null or team_count > 0),
  add constraint tournament_calls_substitute_goalkeepers_allowed check (substitute_goalkeepers_per_team >= 0),
  add constraint tournament_calls_gender_allowed check (gender is null or gender in ('mixed', 'women')),
  add constraint tournament_calls_deposit_positive check (deposit_cents is null or deposit_cents > 0),
  add constraint tournament_calls_total_fee_positive check (total_fee_cents is null or total_fee_cents > 0);

comment on column public.tournament_calls.total_players is
  'The fixed total of players the tournament takes; teams are formed from it. Public.';
comment on column public.tournament_calls.team_count is
  'How many teams. One goalkeeper per team, so this is also the goalkeepers needed. Read by the panel.';
comment on column public.tournament_calls.substitute_goalkeepers_per_team is
  'How many substitute goalkeepers each team may have. One unless the league says otherwise; zero means none. Read by the panel.';
comment on column public.tournament_calls.gender is
  'mixed or women, or null while the league has not said. There is no men''s-only option. Public.';
comment on column public.tournament_calls.deposit_cents is
  'The deposit (seña) paid to enter, in cents. The rest is paid when the tournament starts. Public.';
comment on column public.tournament_calls.total_fee_cents is
  'The whole price of the tournament, in cents, deposit included, when the league has set one. Read by the panel.';

-- ---------------------------------------------------------------------------
-- Templates
-- ---------------------------------------------------------------------------

create table public.tournament_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  competition_key text references public.competitions (key) on update cascade,
  total_players integer,
  team_count integer,
  substitute_goalkeepers_per_team integer not null default 1,
  gender text,
  deposit_cents integer,
  total_fee_cents integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_templates_name_present check (char_length(btrim(name)) between 1 and 120),
  constraint tournament_templates_total_players_positive check (total_players is null or total_players > 0),
  constraint tournament_templates_team_count_positive check (team_count is null or team_count > 0),
  constraint tournament_templates_substitute_goalkeepers_allowed check (substitute_goalkeepers_per_team >= 0),
  constraint tournament_templates_gender_allowed check (gender is null or gender in ('mixed', 'women')),
  constraint tournament_templates_deposit_positive check (deposit_cents is null or deposit_cents > 0),
  constraint tournament_templates_total_fee_positive check (total_fee_cents is null or total_fee_cents > 0)
);

comment on table public.tournament_templates is
  'Reusable tournament structures. Launching a call copies the values and the rules; a later edit to the template never reaches a call. General administrator only.';

create index tournament_templates_competition_idx on public.tournament_templates (competition_key)
  where competition_key is not null;

create trigger tournament_templates_set_updated_at
  before update on public.tournament_templates
  for each row execute function private.set_updated_at();

alter table public.tournament_templates enable row level security;

revoke all on table public.tournament_templates from anon, authenticated;
grant select, insert, update, delete on table public.tournament_templates to authenticated;

create policy tournament_templates_select_league_admin on public.tournament_templates
  for select to authenticated
  using ((select private.can_manage_league()));

create policy tournament_templates_insert_league_admin on public.tournament_templates
  for insert to authenticated
  with check ((select private.can_manage_league()));

create policy tournament_templates_update_league_admin on public.tournament_templates
  for update to authenticated
  using ((select private.can_manage_league()))
  with check ((select private.can_manage_league()));

create policy tournament_templates_delete_league_admin on public.tournament_templates
  for delete to authenticated
  using ((select private.can_manage_league()));

-- ---------------------------------------------------------------------------
-- Quota rules
-- ---------------------------------------------------------------------------

create table public.tournament_quota_rules (
  id uuid primary key default gen_random_uuid(),
  -- Exactly one owner. A template's rules go with it; a call is never deleted,
  -- and if one ever is, its rules mean nothing without it.
  template_id uuid references public.tournament_templates (id) on delete cascade,
  call_id uuid references public.tournament_calls (id) on delete cascade,
  dimension text not null,
  -- A category number as text ('3') or a position ('defensa').
  match_value text not null,
  min_count integer,
  max_count integer,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_quota_rules_one_owner check (num_nonnulls(template_id, call_id) = 1),
  constraint tournament_quota_rules_dimension_allowed check (dimension in ('category', 'position')),
  -- The same vocabularies the rest of the schema uses: the four positions of
  -- the registration form, and a category as the positive integer
  -- `player_categories` stores. Nested CASEs because AND does not promise to
  -- test the pattern before the cast.
  constraint tournament_quota_rules_value_allowed check (
    case dimension
      when 'position' then match_value in ('arquero', 'defensa', 'ala', 'center')
      when 'category' then
        case when match_value ~ '^[1-9][0-9]{0,9}$'
          then match_value::bigint <= 2147483647
          else false
        end
      else false
    end
  ),
  constraint tournament_quota_rules_bound_present check (min_count is not null or max_count is not null),
  constraint tournament_quota_rules_min_positive check (min_count is null or min_count > 0),
  constraint tournament_quota_rules_max_positive check (max_count is null or max_count > 0),
  constraint tournament_quota_rules_min_not_above_max check (
    min_count is null or max_count is null or min_count <= max_count
  ),
  constraint tournament_quota_rules_sort_order_present check (sort_order >= 0),
  -- One rule per category or position per owner: two would contradict each
  -- other. NULLs are distinct, so a template's rule never collides with a
  -- call's. Each also serves as the index for its foreign key.
  constraint tournament_quota_rules_template_unique unique (template_id, dimension, match_value),
  constraint tournament_quota_rules_call_unique unique (call_id, dimension, match_value)
);

comment on table public.tournament_quota_rules is
  'Quotas per tournament, by category or by position, belonging to one template or one call. Over a quota nobody is rejected: the registration slice places the extra person as a substitute or on a waiting list. Not public.';
comment on column public.tournament_quota_rules.match_value is
  'A positive category number as text, or one of arquero, defensa, ala, center. A person who declares two positions counts toward both position rules.';

create trigger tournament_quota_rules_set_updated_at
  before update on public.tournament_quota_rules
  for each row execute function private.set_updated_at();

alter table public.tournament_quota_rules enable row level security;

revoke all on table public.tournament_quota_rules from anon, authenticated;
grant select, insert, update, delete on table public.tournament_quota_rules to authenticated;

create policy tournament_quota_rules_select_league_admin on public.tournament_quota_rules
  for select to authenticated
  using ((select private.can_manage_league()));

-- Sporting management forms the teams, so it reads the quotas of the calls it
-- can already see: published ones. Never a draft's, never a template's.
create policy tournament_quota_rules_select_sport on public.tournament_quota_rules
  for select to authenticated
  using (
    (select private.can_manage_sport())
    and call_id is not null
    and exists (
      select 1 from public.tournament_calls c
      where c.id = tournament_quota_rules.call_id and c.status <> 'draft'
    )
  );

create policy tournament_quota_rules_insert_league_admin on public.tournament_quota_rules
  for insert to authenticated
  with check ((select private.can_manage_league()));

create policy tournament_quota_rules_update_league_admin on public.tournament_quota_rules
  for update to authenticated
  using ((select private.can_manage_league()))
  with check ((select private.can_manage_league()));

create policy tournament_quota_rules_delete_league_admin on public.tournament_quota_rules
  for delete to authenticated
  using ((select private.can_manage_league()));

-- ---------------------------------------------------------------------------
-- Launching a call from a template
-- ---------------------------------------------------------------------------

-- One function, so the call and its rules are created together or not at all.
-- The new call is a draft: launching copies the structure, and publishing is
-- still the separate step that changes what the public home says.
create function private.launch_tournament_call(p_template_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  template public.tournament_templates%rowtype;
  created uuid;
begin
  if auth.uid() is null or not coalesce(private.can_manage_league(), false) then
    raise exception 'League administration is required' using errcode = '42501';
  end if;

  select * into template from public.tournament_templates
  where id = p_template_id
  for share;
  if not found then
    raise exception 'Tournament template not found' using errcode = 'P0002';
  end if;

  insert into public.tournament_calls (
    name, competition_key, total_players, team_count,
    substitute_goalkeepers_per_team, gender, deposit_cents, total_fee_cents
  ) values (
    template.name, template.competition_key, template.total_players, template.team_count,
    template.substitute_goalkeepers_per_team, template.gender, template.deposit_cents,
    template.total_fee_cents
  ) returning id into created;

  insert into public.tournament_quota_rules (
    call_id, dimension, match_value, min_count, max_count, sort_order
  )
  select created, r.dimension, r.match_value, r.min_count, r.max_count, r.sort_order
  from public.tournament_quota_rules r
  where r.template_id = p_template_id;

  return created;
end;
$$;

create function public.launch_tournament_call(p_template_id uuid)
returns uuid language sql security invoker set search_path = ''
as $$ select private.launch_tournament_call(p_template_id); $$;

revoke all on function public.launch_tournament_call(uuid), private.launch_tournament_call(uuid)
  from public, anon, authenticated;
grant execute on function public.launch_tournament_call(uuid), private.launch_tournament_call(uuid)
  to authenticated;
