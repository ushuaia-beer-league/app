/**
 * A tournament call as a draft, and the writes it becomes.
 *
 * Pure, like `seasonsDraft.ts` and for the same reason: the rules are the
 * database's, and the form must not offer a state they would refuse.
 * `tournament_calls` wants a name of 1 to 120 characters, a place note of at
 * most 200, a venue that is one of the two cabeceras or nothing, and dates
 * between 2023 and 2100. Everything except the name may be missing: a call is
 * announced before the league has fixed the first night or the rink. The size,
 * goalkeepers, gender condition and money are checked by
 * `tournamentStructureDraft.ts`, which the templates share.
 *
 * One thing that looks like a rule is deliberately a warning: registration
 * closing after the first night. The league has not said it cannot happen, and
 * a constraint the sources only imply is how this project once refused real
 * match sheets.
 */

import type { CompetitionKey, Venue } from '../data/types'
import {
  TOURNAMENT_CALL_STATUSES,
  type TournamentCall,
  type TournamentCallStatus,
} from '../utils/tournament-phase'
import {
  draftFromStructure,
  emptyStructureDraft,
  structureProblems,
  structureRow,
  structureWarnings,
  type StructureDraft,
  type StructureProblemKind,
  type StructureRow,
  type TournamentStructure,
} from './tournamentStructureDraft'

/** What each state is called in the panel. */
export const CALL_STATUS_NAMES: Record<TournamentCallStatus, string> = {
  draft: 'Borrador',
  open: 'Inscripción abierta',
  closed: 'Inscripción cerrada',
  started: 'En curso',
  finished: 'Terminado',
  cancelled: 'Cancelado',
}

/** The same bounds `tournament_calls_name_present` and its note twin carry. */
export const CALL_NAME_MAX = 120
export const CALL_VENUE_NOTE_MAX = 200
const FIRST_DAY = '2023-01-01'
const LAST_DAY = '2100-12-31'

/** One row of `tournament_calls`, as the panel reads it. */
export interface TournamentCallRecord
  extends TournamentCall, TournamentStructure {
  /** The season it may be linked to. The form does not set it yet. */
  seasonId: string | null
  createdAt: string
}

/** What the operator has typed. Empty text means "not known yet". */
export interface TournamentCallDraft {
  name: string
  competitionKey: '' | CompetitionKey
  startsOn: string
  venue: '' | Venue
  venueNote: string
  registrationClosesOn: string
  /** Size, goalkeepers, gender condition and money, shared with templates. */
  structure: StructureDraft
}

export function emptyCallDraft(): TournamentCallDraft {
  return {
    name: '',
    competitionKey: '',
    startsOn: '',
    venue: '',
    venueNote: '',
    registrationClosesOn: '',
    structure: emptyStructureDraft(),
  }
}

export function draftFromCall(call: TournamentCallRecord): TournamentCallDraft {
  return {
    name: call.name,
    competitionKey: call.competitionKey ?? '',
    startsOn: call.startsOn ?? '',
    venue: call.venue ?? '',
    venueNote: call.venueNote ?? '',
    registrationClosesOn: call.registrationClosesOn ?? '',
    structure: draftFromStructure(call),
  }
}

export type CallProblemKind =
  | 'name-missing'
  | 'name-too-long'
  | 'venue-note-too-long'
  | 'starts-on-invalid'
  | 'registration-closes-on-invalid'
  | StructureProblemKind

export interface CallProblem {
  kind: CallProblemKind
  /** What the panel says out loud, in Spanish. */
  message: string
}

/** A real calendar day inside the range the table accepts, or not. */
function isAcceptedDay(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const day = new Date(`${text}T00:00:00Z`)
  if (Number.isNaN(day.getTime())) return false
  // 31 February rolls into March rather than failing.
  if (!day.toISOString().startsWith(text)) return false
  return text >= FIRST_DAY && text <= LAST_DAY
}

/**
 * A tournament's name as the calls and the templates both store it: 1 to 120
 * characters once trimmed.
 */
export function tournamentNameProblems(
  name: string,
): (CallProblem & { kind: 'name-missing' | 'name-too-long' })[] {
  const trimmed = name.trim()
  if (trimmed === '')
    return [{ kind: 'name-missing', message: 'Escribí el nombre del torneo.' }]
  if (trimmed.length > CALL_NAME_MAX)
    return [
      {
        kind: 'name-too-long',
        message: `El nombre puede tener hasta ${CALL_NAME_MAX} caracteres.`,
      },
    ]
  return []
}

/** Every reason this draft cannot be saved. All are refusals of the table. */
export function callProblems(draft: TournamentCallDraft): CallProblem[] {
  const problems: CallProblem[] = [...tournamentNameProblems(draft.name)]

  if (draft.venueNote.trim().length > CALL_VENUE_NOTE_MAX) {
    problems.push({
      kind: 'venue-note-too-long',
      message: `El lugar puede tener hasta ${CALL_VENUE_NOTE_MAX} caracteres.`,
    })
  }

  if (draft.startsOn !== '' && !isAcceptedDay(draft.startsOn)) {
    problems.push({
      kind: 'starts-on-invalid',
      message:
        'La fecha de comienzo tiene que ser un día real entre 2023 y 2100.',
    })
  }

  if (
    draft.registrationClosesOn !== '' &&
    !isAcceptedDay(draft.registrationClosesOn)
  ) {
    problems.push({
      kind: 'registration-closes-on-invalid',
      message:
        'La fecha de cierre de inscripción tiene que ser un día real entre 2023 y 2100.',
    })
  }

  return [...problems, ...structureProblems(draft.structure)]
}

/** What is legal and still worth a second look. Never blocks the save. */
export function callWarnings(draft: TournamentCallDraft): string[] {
  const warnings =
    draft.startsOn !== '' &&
    draft.registrationClosesOn !== '' &&
    draft.registrationClosesOn > draft.startsOn
      ? [
          'La inscripción cierra después de que empieza el torneo. Se puede guardar igual, si es lo que decidió la liga.',
        ]
      : []
  return [...warnings, ...structureWarnings(draft.structure)]
}

/**
 * The columns the form writes. Never the status, which moves only through
 * `callTransitions()`, and never the season, which this form does not offer.
 */
export type TournamentCallRow = StructureRow & {
  name: string
  competition_key: CompetitionKey | null
  starts_on: string | null
  venue: Venue | null
  venue_note: string | null
  registration_closes_on: string | null
}

/** The draft as a row, or null when the table would refuse it. */
export function callRow(draft: TournamentCallDraft): TournamentCallRow | null {
  const structure = structureRow(draft.structure)
  if (structure === null || callProblems(draft).length > 0) return null

  const note = draft.venueNote.trim()

  return {
    name: draft.name.trim(),
    competition_key: draft.competitionKey === '' ? null : draft.competitionKey,
    starts_on: draft.startsOn === '' ? null : draft.startsOn,
    venue: draft.venue === '' ? null : draft.venue,
    venue_note: note === '' ? null : note,
    registration_closes_on:
      draft.registrationClosesOn === '' ? null : draft.registrationClosesOn,
    ...structure,
  }
}

export interface CallTransition {
  to: TournamentCallStatus
  /** The button's words. */
  label: string
  /**
   * What the panel says before doing it, for the two steps that change what
   * the public home says: publishing and cancelling.
   */
  confirm?: string
}

const PUBLISH_NOTE =
  'Desde que la publicás, el inicio del sitio anuncia este torneo y pliega la temporada actual en «Torneos anteriores».'
const CANCEL_NOTE =
  'Deja de anunciarse en el sitio, y desde el panel no se puede volver atrás.'

/**
 * Where a call can go from where it is. A draft can only be published: a
 * cancelled call is readable by anybody, and a draft that was never announced
 * has no business becoming public just to be cancelled. Finished and cancelled
 * are the end.
 */
export function callTransitions(
  status: TournamentCallStatus,
): CallTransition[] {
  const start: CallTransition = { to: 'started', label: 'Marcar que empezó' }
  const cancel: CallTransition = {
    to: 'cancelled',
    label: 'Cancelar el torneo',
    confirm: CANCEL_NOTE,
  }

  switch (status) {
    case 'draft':
      return [{ to: 'open', label: 'Publicar', confirm: PUBLISH_NOTE }]
    case 'open':
      return [{ to: 'closed', label: 'Cerrar la inscripción' }, start, cancel]
    case 'closed':
      return [{ to: 'open', label: 'Reabrir la inscripción' }, start, cancel]
    case 'started':
      return [{ to: 'finished', label: 'Marcar que terminó' }]
    case 'finished':
    case 'cancelled':
      return []
  }
}

/** By state in the order the states run, then soonest first, undated last. */
export function sortedCalls(
  calls: readonly TournamentCallRecord[],
): TournamentCallRecord[] {
  const rank = (status: TournamentCallStatus) =>
    TOURNAMENT_CALL_STATUSES.indexOf(status)

  return [...calls].sort((a, b) => {
    if (a.status !== b.status) return rank(a.status) - rank(b.status)
    if (a.startsOn !== b.startsOn) {
      if (a.startsOn === null) return 1
      if (b.startsOn === null) return -1
      return a.startsOn < b.startsOn ? -1 : 1
    }
    return a.name.localeCompare(b.name, 'es')
  })
}
