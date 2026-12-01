/**
 * A tournament template as a draft, and the row it becomes.
 *
 * A template ("plantilla de torneo para convocatoria") is a call's structure
 * kept for reuse: a name, optionally a competition, and the same size,
 * goalkeepers, gender condition and money a call carries, checked by the same
 * module. Launching a call from it copies the values, so nothing here ever
 * reaches a call that already exists.
 */

import type { CompetitionKey } from '../data/types'
import {
  tournamentNameProblems,
  type CallProblem,
} from './tournamentCallsDraft'
import {
  draftFromStructure,
  emptyStructureDraft,
  structureProblems,
  structureRow,
  structureWarnings,
  type StructureDraft,
  type StructureRow,
  type TournamentStructure,
} from './tournamentStructureDraft'

/** One row of `tournament_templates`, as the panel reads it. */
export interface TournamentTemplateRecord extends TournamentStructure {
  id: string
  name: string
  competitionKey: CompetitionKey | null
  createdAt: string
}

export interface TournamentTemplateDraft {
  name: string
  competitionKey: '' | CompetitionKey
  structure: StructureDraft
}

export function emptyTemplateDraft(): TournamentTemplateDraft {
  return { name: '', competitionKey: '', structure: emptyStructureDraft() }
}

export function draftFromTemplate(
  template: TournamentTemplateRecord,
): TournamentTemplateDraft {
  return {
    name: template.name,
    competitionKey: template.competitionKey ?? '',
    structure: draftFromStructure(template),
  }
}

/** Every reason the table would refuse this template. */
export function templateProblems(
  draft: TournamentTemplateDraft,
): Pick<CallProblem, 'kind' | 'message'>[] {
  return [
    ...tournamentNameProblems(draft.name),
    ...structureProblems(draft.structure),
  ]
}

export function templateWarnings(draft: TournamentTemplateDraft): string[] {
  return structureWarnings(draft.structure)
}

export type TournamentTemplateRow = StructureRow & {
  name: string
  competition_key: CompetitionKey | null
}

/** The draft as a row, or null when the table would refuse it. */
export function templateRow(
  draft: TournamentTemplateDraft,
): TournamentTemplateRow | null {
  const structure = structureRow(draft.structure)
  if (structure === null || templateProblems(draft).length > 0) return null

  return {
    name: draft.name.trim(),
    competition_key: draft.competitionKey === '' ? null : draft.competitionKey,
    ...structure,
  }
}

/** Alphabetical, the way an operator looks for one. */
export function sortedTemplates(
  templates: readonly TournamentTemplateRecord[],
): TournamentTemplateRecord[] {
  return [...templates].sort((a, b) => a.name.localeCompare(b.name, 'es'))
}
