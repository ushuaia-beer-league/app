/**
 * A tournament's structure and conditions as a draft, shared by the call form
 * and the template form, which write the same six columns.
 *
 * The rules are the database's: every count is a whole number above zero or
 * nothing, the substitute goalkeepers per team are zero or more (zero means
 * none), the gender condition is mixed or women's or not said yet, and the two
 * amounts are positive pesos with at most two decimals, stored in cents.
 *
 * Two things that look like rules are warnings, for the reason
 * `tournamentCallsDraft.ts` gives: more teams than players, and a deposit
 * larger than the total fee. Both are odd and neither has been ruled out by
 * the league.
 */

import { formatPesos } from '../utils/money'
import {
  isTournamentGender,
  type TournamentGender,
} from '../utils/tournament-phase'

/** What each condition is called in the panel. */
export const GENDER_NAMES: Record<TournamentGender, string> = {
  mixed: 'Mixto',
  women: 'Femenino',
}

/** The largest value an `integer` column holds, cents included. */
const INTEGER_MAX = 2_147_483_647

/** The structure as stored, read back from a call or a template. */
export interface TournamentStructure {
  totalPlayers: number | null
  teamCount: number | null
  substituteGoalkeepersPerTeam: number
  gender: TournamentGender | null
  depositCents: number | null
  totalFeeCents: number | null
}

/** What the operator has typed. Empty text means "not set yet". */
export interface StructureDraft {
  totalPlayers: string
  teamCount: string
  substituteGoalkeepersPerTeam: string
  gender: '' | TournamentGender
  /** Pesos, as typed: `15000` or `15000.50`. */
  deposit: string
  totalFee: string
}

export function emptyStructureDraft(): StructureDraft {
  return {
    totalPlayers: '',
    teamCount: '',
    // The league's answer: a team may also have a substitute goalkeeper.
    substituteGoalkeepersPerTeam: '1',
    gender: '',
    deposit: '',
    totalFee: '',
  }
}

/** Cents as the pesos an input shows: `1500000` → `15000`, `1500050` → `15000.50`. */
export function pesosFromCents(cents: number | null): string {
  if (cents === null) return ''
  const pesos = Math.trunc(cents / 100)
  const rest = cents % 100
  return rest === 0
    ? String(pesos)
    : `${pesos}.${String(rest).padStart(2, '0')}`
}

export function draftFromStructure(
  structure: TournamentStructure,
): StructureDraft {
  return {
    totalPlayers: structure.totalPlayers?.toString() ?? '',
    teamCount: structure.teamCount?.toString() ?? '',
    substituteGoalkeepersPerTeam: String(
      structure.substituteGoalkeepersPerTeam,
    ),
    gender: structure.gender ?? '',
    deposit: pesosFromCents(structure.depositCents),
    totalFee: pesosFromCents(structure.totalFeeCents),
  }
}

/** A whole number at least `floor`, nothing for empty text, or `invalid`. */
export function parseCount(
  text: string,
  floor: 0 | 1 = 1,
): number | null | 'invalid' {
  const value = text.trim()
  if (value === '') return null
  if (!/^\d+$/.test(value)) return 'invalid'
  const count = Number(value)
  return count >= floor && count <= INTEGER_MAX ? count : 'invalid'
}

/**
 * Pesos as cents. A comma is read as the decimal mark, because that is how an
 * Argentine operator writes it; thousands separators are refused rather than
 * guessed, since `15.000` could mean fifteen pesos or fifteen thousand.
 */
export function parsePesos(text: string): number | null | 'invalid' {
  const value = text.trim().replace(',', '.')
  if (value === '') return null
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return 'invalid'
  const cents = Math.round(Number(value) * 100)
  return cents > 0 && cents <= INTEGER_MAX ? cents : 'invalid'
}

export type StructureProblemKind =
  | 'total-players-invalid'
  | 'team-count-invalid'
  | 'substitute-goalkeepers-invalid'
  | 'deposit-invalid'
  | 'total-fee-invalid'

export interface StructureProblem {
  kind: StructureProblemKind
  message: string
}

/** Every reason the table would refuse these values. */
export function structureProblems(draft: StructureDraft): StructureProblem[] {
  const problems: StructureProblem[] = []

  if (parseCount(draft.totalPlayers) === 'invalid')
    problems.push({
      kind: 'total-players-invalid',
      message:
        'El total de jugadores tiene que ser un número entero mayor que 0.',
    })
  if (parseCount(draft.teamCount) === 'invalid')
    problems.push({
      kind: 'team-count-invalid',
      message: 'Los equipos tienen que ser un número entero mayor que 0.',
    })
  const substitutes = parseCount(draft.substituteGoalkeepersPerTeam, 0)
  if (substitutes === 'invalid' || substitutes === null)
    problems.push({
      kind: 'substitute-goalkeepers-invalid',
      message:
        'Los arqueros suplentes por equipo tienen que ser un número entero: 0 si no se permiten.',
    })
  if (parsePesos(draft.deposit) === 'invalid')
    problems.push({
      kind: 'deposit-invalid',
      message:
        'La seña tiene que ser un monto mayor que 0, sin puntos de miles y con hasta dos decimales.',
    })
  if (parsePesos(draft.totalFee) === 'invalid')
    problems.push({
      kind: 'total-fee-invalid',
      message:
        'El costo total tiene que ser un monto mayor que 0, sin puntos de miles y con hasta dos decimales.',
    })

  return problems
}

/** Legal, and still worth a second look. Never blocks the save. */
export function structureWarnings(draft: StructureDraft): string[] {
  const warnings: string[] = []
  const total = parseCount(draft.totalPlayers)
  const teams = parseCount(draft.teamCount)
  const deposit = parsePesos(draft.deposit)
  const fee = parsePesos(draft.totalFee)

  if (typeof total === 'number' && typeof teams === 'number' && teams > total)
    warnings.push(
      'Hay más equipos que jugadores en total. Se puede guardar igual.',
    )
  if (typeof deposit === 'number' && typeof fee === 'number' && deposit > fee)
    warnings.push(
      'La seña es mayor que el costo total. Se puede guardar igual, si es lo que decidió la liga.',
    )

  return warnings
}

/** The six columns both `tournament_calls` and `tournament_templates` carry. */
export type StructureRow = {
  total_players: number | null
  team_count: number | null
  substitute_goalkeepers_per_team: number
  gender: TournamentGender | null
  deposit_cents: number | null
  total_fee_cents: number | null
}

/**
 * The six columns as the database answers them. A gender the site does not
 * know reads as not said, rather than as one of the two it does.
 */
export function structureFromRow(row: {
  total_players: number | null
  team_count: number | null
  substitute_goalkeepers_per_team: number
  gender: string | null
  deposit_cents: number | null
  total_fee_cents: number | null
}): TournamentStructure {
  return {
    totalPlayers: row.total_players,
    teamCount: row.team_count,
    substituteGoalkeepersPerTeam: row.substitute_goalkeepers_per_team,
    gender: isTournamentGender(row.gender) ? row.gender : null,
    depositCents: row.deposit_cents,
    totalFeeCents: row.total_fee_cents,
  }
}

const asNumber = (value: number | null | 'invalid') =>
  typeof value === 'number' ? value : null

/** The draft as columns, or null when the table would refuse it. */
export function structureRow(draft: StructureDraft): StructureRow | null {
  if (structureProblems(draft).length > 0) return null

  return {
    total_players: asNumber(parseCount(draft.totalPlayers)),
    team_count: asNumber(parseCount(draft.teamCount)),
    substitute_goalkeepers_per_team:
      asNumber(parseCount(draft.substituteGoalkeepersPerTeam, 0)) ?? 1,
    gender: draft.gender === '' ? null : draft.gender,
    deposit_cents: asNumber(parsePesos(draft.deposit)),
    total_fee_cents: asNumber(parsePesos(draft.totalFee)),
  }
}

/** The structure in short phrases for a list, leaving out what is not set. */
export function structureFacts(structure: TournamentStructure): string[] {
  const facts: string[] = []
  const {
    totalPlayers,
    teamCount,
    substituteGoalkeepersPerTeam: substitutes,
  } = structure

  if (totalPlayers !== null)
    facts.push(
      `${totalPlayers} ${totalPlayers === 1 ? 'jugador' : 'jugadores'}`,
    )
  if (teamCount !== null)
    facts.push(`${teamCount} ${teamCount === 1 ? 'equipo' : 'equipos'}`)
  facts.push(
    substitutes === 0
      ? 'Sin arqueros suplentes'
      : `${substitutes} ${substitutes === 1 ? 'arquero suplente' : 'arqueros suplentes'} por equipo`,
  )
  if (structure.gender !== null) facts.push(GENDER_NAMES[structure.gender])
  if (structure.depositCents !== null)
    facts.push(`Seña ${formatPesos(structure.depositCents)}`)
  if (structure.totalFeeCents !== null)
    facts.push(`Costo total ${formatPesos(structure.totalFeeCents)}`)

  return facts
}
