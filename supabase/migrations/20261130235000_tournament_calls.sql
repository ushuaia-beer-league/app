-- Tournament calls: the league announcing its next tournament.
--
-- The league asked for the public home to change the moment a call for the
-- next tournament goes out: the coming tournaments appear with their start
-- date, name and place, and the season that is ending folds into a box under
-- "Torneos anteriores". A call is therefore the thing the home reads, and it is
-- published before any season, team or fixture for that tournament exists.
--
-- That is why a call is its own table and not a season. `seasons` holds one row
-- per year (`seasons_year_unique`), and a league that runs a winter Beer League
-- and a summer women's tournament in the same year needs two calls in it. The
-- links to a competition and to a season are both optional: a call for a new
-- kind of tournament has no competition key yet, and the season is created
-- later, when there is a fixture to hang on it.
--
-- Where: the two cabeceras are a vocabulary, exactly as on `matches`, and any
-- other place (another rink, a gym for the first meeting) is written as text and
-- rendered as written. Both may be empty: an unknown place is published as a
-- gap, never invented.
--
-- Who: only the general administrator creates, edits, publishes and cancels a
-- call, the same rule as seasons, because a call decides what the home says.
-- Everybody reads every call that is not a draft. A draft is invisible to
-- visitors and to the other two roles, so it can be prepared without being
-- announced. There is no delete: a call that will not happen is cancelled, so
-- the record of what was announced survives, the way a team is deactivated.
--
-- Every column is public once the call is: nothing here is internal, so the
-- grant is per table rather than per column.

create table public.tournament_calls (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  competition_key text references public.competitions (key) on update cascade,
  -- Set null rather than restrict: the call stands on its own, and a season
  -- removed by mistake must not take the announcement with it.
  season_id uuid references public.seasons (id) on delete set null,
  starts_on date,
  venue text,
  venue_note text,
  status text not null default 'draft',
  registration_closes_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tournament_calls_name_present check (char_length(btrim(name)) between 1 and 120),
  constraint tournament_calls_venue_allowed check (venue is null or venue in ('bahia', 'poli')),
  constraint tournament_calls_venue_note_present check (
    venue_note is null or char_length(btrim(venue_note)) between 1 and 200
  ),
  constraint tournament_calls_status_allowed check (
    status in ('draft', 'open', 'closed', 'started', 'finished', 'cancelled')
  ),
  -- Typo guards, the same bounds a season's year carries.
  constraint tournament_calls_starts_on_range check (
    starts_on is null or starts_on between date '2023-01-01' and date '2100-12-31'
  ),
  constraint tournament_calls_registration_closes_on_range check (
    registration_closes_on is null
    or registration_closes_on between date '2023-01-01' and date '2100-12-31'
  )
);

comment on table public.tournament_calls is
  'Calls for the next tournaments. The public home shows every call that is not a draft and folds the previous season away while one is upcoming or started. Written by the general administrator only; cancelled, never deleted.';
comment on column public.tournament_calls.status is
  'draft (invisible), open (registration open), closed (registration closed), started, finished, cancelled. Only open, closed and started calls are shown as upcoming.';
comment on column public.tournament_calls.venue is
  'One of the two cabeceras, bahia or poli, or null. Any other place goes in venue_note.';
comment on column public.tournament_calls.venue_note is
  'Free text for a place that is not a cabecera, or a detail beside one. Rendered as written.';
comment on column public.tournament_calls.registration_closes_on is
  'Nullable and deliberately unconstrained against starts_on: the league has not said registration must close before the first night.';

create index tournament_calls_competition_idx on public.tournament_calls (competition_key)
  where competition_key is not null;
create index tournament_calls_season_idx on public.tournament_calls (season_id)
  where season_id is not null;

create trigger tournament_calls_set_updated_at
  before update on public.tournament_calls
  for each row execute function private.set_updated_at();

alter table public.tournament_calls enable row level security;

revoke all on table public.tournament_calls from anon, authenticated;
grant select on table public.tournament_calls to anon, authenticated;
grant insert, update on table public.tournament_calls to authenticated;

-- A plain comparison, no helper: anon holds no usage on the private schema.
create policy tournament_calls_select_published on public.tournament_calls
  for select to anon, authenticated
  using (status <> 'draft');

create policy tournament_calls_select_league_admin on public.tournament_calls
  for select to authenticated
  using ((select private.can_manage_league()));

create policy tournament_calls_insert_league_admin on public.tournament_calls
  for insert to authenticated
  with check ((select private.can_manage_league()));

create policy tournament_calls_update_league_admin on public.tournament_calls
  for update to authenticated
  using ((select private.can_manage_league()))
  with check ((select private.can_manage_league()));
