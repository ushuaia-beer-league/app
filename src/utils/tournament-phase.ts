/**
 * Which tournaments the home announces, and whether the previous one folds away.
 *
 * The league asked for the home to change the moment the call for the next
 * tournament goes out: the coming tournaments are listed with their start date,
 * name and place, and the season that is ending shrinks into a box under
 * "Torneos anteriores". Once the new tournament is running the old one stays
 * folded, because by then it is history.
 *
 * Pure, and kept out of the components, because "upcoming" is a rule with edges
 * that are easy to get wrong in a template: a call that starts today is still
 * upcoming, a call with no date yet is announced with the gap showing, a
 * cancelled call is never announced, and a running tournament keeps the fold
 * closed even though its first night has passed.
 *
 * Dates are calendar days, `YYYY-MM-DD`, so they compare as strings.
 */

import type { CompetitionKey, Venue } from '../data/types'

/** The six states `tournament_calls_status_allowed` lists, in their order. */
export const TOURNAMENT_CALL_STATUSES = [
  'draft',
  'open',
  'closed',
  'started',
  'finished',
  'cancelled',
] as const

export type TournamentCallStatus = (typeof TOURNAMENT_CALL_STATUSES)[number]

export function isTournamentCallStatus(
  value: unknown,
): value is TournamentCallStatus {
  return (
    typeof value === 'string' &&
    (TOURNAMENT_CALL_STATUSES as readonly string[]).includes(value)
  )
}

/** A call names one of the two cabeceras, or none. */
export function isTournamentVenue(value: unknown): value is Venue {
  return value === 'bahia' || value === 'poli'
}

/**
 * The gender condition `tournament_calls_gender_allowed` lists. The league
 * said mixed or women's, and that there is no men's-only option for now.
 */
export const TOURNAMENT_GENDERS = ['mixed', 'women'] as const

export type TournamentGender = (typeof TOURNAMENT_GENDERS)[number]

export function isTournamentGender(value: unknown): value is TournamentGender {
  return value === 'mixed' || value === 'women'
}

/** One published call, as the public site reads it. */
export interface TournamentCall {
  id: string
  /** Data, never translated: it is the name the league gave the tournament. */
  name: string
  competitionKey: CompetitionKey | null
  /** Null while the first night is not fixed; published as a gap. */
  startsOn: string | null
  venue: Venue | null
  /** Any other place, or a detail beside a cabecera, as the league wrote it. */
  venueNote: string | null
  status: TournamentCallStatus
  registrationClosesOn: string | null
  /** Mixed or women's; null while the league has not said. */
  gender: TournamentGender | null
  /** The fixed total of players the tournament takes. */
  totalPlayers: number | null
  /** The deposit (seña) paid to enter, in cents. */
  depositCents: number | null
}

export interface TournamentPhase {
  /** What the home announces, soonest first and undated last. */
  upcoming: TournamentCall[]
  /** Whether the previous tournament folds into "Torneos anteriores". */
  collapsePrevious: boolean
}

/** The states in which a tournament is still ahead of the people reading. */
const ANNOUNCED: ReadonlySet<TournamentCallStatus> = new Set([
  'open',
  'closed',
  'started',
])

function isUpcoming(call: TournamentCall, today: string): boolean {
  return (
    ANNOUNCED.has(call.status) &&
    (call.startsOn === null || call.startsOn >= today)
  )
}

function bySoonest(a: TournamentCall, b: TournamentCall): number {
  if (a.startsOn !== b.startsOn) {
    if (a.startsOn === null) return 1
    if (b.startsOn === null) return -1
    return a.startsOn < b.startsOn ? -1 : 1
  }
  return a.name.localeCompare(b.name, 'es')
}

/**
 * The upcoming list and the fold, from the published calls and today's date.
 *
 * A draft or a cancelled call never counts, whatever its date: a draft has not
 * been announced and a cancelled one will not happen. A finished one does not
 * count either, so when the new tournament ends the home goes back to showing
 * whichever season is current.
 */
export function tournamentPhase(
  calls: readonly TournamentCall[],
  today: string,
): TournamentPhase {
  const upcoming = calls
    .filter((call) => isUpcoming(call, today))
    .sort(bySoonest)

  return {
    upcoming,
    collapsePrevious:
      upcoming.length > 0 || calls.some((call) => call.status === 'started'),
  }
}
