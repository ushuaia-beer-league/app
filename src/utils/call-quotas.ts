/**
 * How the people registered for a call stand against its structure and quotas.
 *
 * The league's rules (knowledge base, section 9 item 14): a tournament takes a
 * fixed total of players, one goalkeeper per team plus, optionally, substitute
 * goalkeepers up to a number per team, and quotas by the organizer's category
 * and by position with a minimum, a maximum or both. **Over a quota nobody is
 * rejected**: the extra person stays as a substitute or on a waiting list. So
 * this module never refuses anybody. It counts and says, per rule, whether the
 * call is short, inside the bounds or over them, and the registration slice
 * decides what to do with that.
 *
 * Two counting choices, said once here because they decide every number:
 *
 * - **Only players count toward the total and the quotas.** A participant who
 *   registered as a substitute is not one of the tournament's players
 *   (substitutes are not roster players in this league), so they count only in
 *   the substitute-goalkeeper check, and only when they declared arquero.
 * - **A participant with two positions counts toward both position rules.** The
 *   registration form lets a player tick up to two, and either may be the one
 *   the teams need, so a `defensa,center` player is one defensa and one center.
 *   Position counts can therefore add up to more than the players registered;
 *   a category is one number per person, so category counts never do.
 *
 * Pure, no I/O, like every rule under `src/utils`.
 */

/** What a quota is about, as `tournament_quota_rules_dimension_allowed` lists. */
export const QUOTA_DIMENSIONS = ['category', 'position'] as const

export type QuotaDimension = (typeof QUOTA_DIMENSIONS)[number]

/** The four positions the registration form offers, in its order. */
export const QUOTA_POSITIONS = ['arquero', 'defensa', 'ala', 'center'] as const

export type QuotaPosition = (typeof QUOTA_POSITIONS)[number]

export function isQuotaDimension(value: unknown): value is QuotaDimension {
  return value === 'category' || value === 'position'
}

export function isQuotaPosition(value: unknown): value is QuotaPosition {
  return (
    typeof value === 'string' &&
    (QUOTA_POSITIONS as readonly string[]).includes(value)
  )
}

/** One quota: a category number as text (`'3'`) or a position. */
export interface QuotaRule {
  dimension: QuotaDimension
  matchValue: string
  /** At least this many, or null for no floor. */
  minCount: number | null
  /** At most this many, or null for no ceiling. */
  maxCount: number | null
}

/** The size of the call. A null is a number the league has not set yet. */
export interface CallStructure {
  totalPlayers: number | null
  teamCount: number | null
  substituteGoalkeepersPerTeam: number
}

export type ParticipantRole = 'player' | 'substitute'

/** One person registered for the call, as far as the quotas care. */
export interface QuotaParticipant {
  /** The organizer's category, or null when the person has none yet. */
  category: number | null
  /** One or two of the four positions. */
  positions: readonly string[]
  role: ParticipantRole
}

/** A floor and a ceiling, either of which may be missing. */
export interface Bounds {
  min: number | null
  max: number | null
}

export type QuotaState = 'short' | 'ok' | 'over'

export interface Tally {
  bounds: Bounds
  count: number
  state: QuotaState
}

export interface RuleTally<R extends QuotaRule = QuotaRule> extends Tally {
  rule: R
}

export interface CallQuotaReport<R extends QuotaRule = QuotaRule> {
  /** One per rule, in the order the rules were given. */
  rules: RuleTally<R>[]
  /** Players against the fixed total: short below it, over above it. */
  total: Tally
  /** Players who declared arquero against one per team. */
  goalkeepers: Tally
  /** Substitutes who declared arquero against the allowance per team. */
  substituteGoalkeepers: Tally
  /** Players with no category, whom no category rule can count. */
  uncategorized: number
}

/** Short below the floor, over above the ceiling, ok otherwise. */
export function quotaState(count: number, bounds: Bounds): QuotaState {
  if (bounds.min !== null && count < bounds.min) return 'short'
  if (bounds.max !== null && count > bounds.max) return 'over'
  return 'ok'
}

/** Whether a rule counts this participant, whatever their role. */
export function ruleMatches(
  rule: QuotaRule,
  participant: QuotaParticipant,
): boolean {
  if (rule.dimension === 'position')
    return participant.positions.includes(rule.matchValue)
  return (
    participant.category !== null &&
    participant.category === Number(rule.matchValue)
  )
}

function tally(count: number, bounds: Bounds): Tally {
  return { bounds, count, state: quotaState(count, bounds) }
}

const declaresGoalkeeper = (participant: QuotaParticipant) =>
  participant.positions.includes('arquero')

/**
 * Every rule's count and state, the total, and the two goalkeeper checks.
 *
 * With no team count there is nothing to compare goalkeepers against, so both
 * goalkeeper checks have no bounds and read ok: an unset number is a gap the
 * panel shows, never a shortage invented here.
 */
export function callQuotaReport<R extends QuotaRule>(
  structure: CallStructure,
  rules: readonly R[],
  participants: readonly QuotaParticipant[],
): CallQuotaReport<R> {
  const players = participants.filter(
    (participant) => participant.role === 'player',
  )
  const substitutes = participants.filter(
    (participant) => participant.role === 'substitute',
  )
  const teams = structure.teamCount

  return {
    rules: rules.map((rule) => ({
      rule,
      ...tally(players.filter((player) => ruleMatches(rule, player)).length, {
        min: rule.minCount,
        max: rule.maxCount,
      }),
    })),
    total: tally(players.length, {
      min: structure.totalPlayers,
      max: structure.totalPlayers,
    }),
    goalkeepers: tally(players.filter(declaresGoalkeeper).length, {
      min: teams,
      max: teams,
    }),
    substituteGoalkeepers: tally(
      substitutes.filter(declaresGoalkeeper).length,
      {
        min: null,
        max:
          teams === null
            ? null
            : teams * structure.substituteGoalkeepersPerTeam,
      },
    ),
    uncategorized: players.filter((player) => player.category === null).length,
  }
}
