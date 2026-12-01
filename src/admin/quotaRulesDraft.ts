/**
 * A quota rule as a draft, and the row it becomes.
 *
 * `tournament_quota_rules` wants a dimension (category or position), a value
 * from that dimension's vocabulary (a whole category number above zero, or one
 * of the four positions), a minimum, a maximum or both, each above zero, the
 * minimum not above the maximum, and one rule per category or position for
 * each call or template. This module refuses the same things before the
 * database has to, and says why in Spanish.
 *
 * Over a quota nobody is rejected (knowledge base, section 9 item 14): a rule
 * here only says what the league is aiming for.
 */

import { SPORT_POSITIONS } from '../player/sportLevels'
import {
  isQuotaPosition,
  type QuotaDimension,
  type QuotaRule,
} from '../utils/call-quotas'
import { parseCount } from './tournamentStructureDraft'

/** Which call or template a rule belongs to. A rule has exactly one. */
export type QuotaOwner = { kind: 'call' | 'template'; id: string }

/** One row of `tournament_quota_rules`, as the panel reads it. */
export interface QuotaRuleRecord extends QuotaRule {
  id: string
  callId: string | null
  templateId: string | null
  sortOrder: number
}

export interface QuotaRuleDraft {
  dimension: QuotaDimension
  /** The category number as typed, or the chosen position. */
  matchValue: string
  minCount: string
  maxCount: string
}

export function emptyRuleDraft(): QuotaRuleDraft {
  return { dimension: 'category', matchValue: '', minCount: '', maxCount: '' }
}

export function draftFromRule(rule: QuotaRule): QuotaRuleDraft {
  return {
    dimension: rule.dimension,
    matchValue: rule.matchValue,
    minCount: rule.minCount?.toString() ?? '',
    maxCount: rule.maxCount?.toString() ?? '',
  }
}

/** The value the table stores: `'3'` for ` 03 `, a position as chosen. */
function canonicalValue(draft: QuotaRuleDraft): string | null {
  if (draft.dimension === 'position')
    return isQuotaPosition(draft.matchValue) ? draft.matchValue : null
  const category = parseCount(draft.matchValue)
  return typeof category === 'number' ? String(category) : null
}

/** «Categoría 3» or «Defensa». */
export function ruleLabel(rule: Pick<QuotaRule, 'dimension' | 'matchValue'>) {
  if (rule.dimension === 'category') return `Categoría ${rule.matchValue}`
  return (
    SPORT_POSITIONS.find((position) => position.value === rule.matchValue)
      ?.label ?? rule.matchValue
  )
}

/** «entre 4 y 8», «al menos 4», «hasta 8», or «exactamente 4». */
export function boundsLabel(
  rule: Pick<QuotaRule, 'minCount' | 'maxCount'>,
): string {
  const { minCount: min, maxCount: max } = rule
  if (min !== null && max !== null)
    return min === max ? `exactamente ${min}` : `entre ${min} y ${max}`
  if (min !== null) return `al menos ${min}`
  return `hasta ${max}`
}

export type RuleProblemKind =
  | 'value-missing'
  | 'category-invalid'
  | 'position-invalid'
  | 'bound-missing'
  | 'min-invalid'
  | 'max-invalid'
  | 'min-above-max'
  | 'duplicate'

export interface RuleProblem {
  kind: RuleProblemKind
  message: string
}

/**
 * Every reason the table would refuse this rule. `siblings` are the rules the
 * same call or template already has, so a second rule for the same category
 * is caught here; `editingId` is the rule being edited, which may keep its own
 * value.
 */
export function ruleProblems(
  draft: QuotaRuleDraft,
  siblings: readonly QuotaRuleRecord[],
  editingId: string | null,
): RuleProblem[] {
  const problems: RuleProblem[] = []
  const typed = draft.matchValue.trim()
  const value = canonicalValue(draft)

  if (typed === '') {
    problems.push({
      kind: 'value-missing',
      message:
        draft.dimension === 'category'
          ? 'Escribí el número de categoría.'
          : 'Elegí la posición.',
    })
  } else if (value === null) {
    problems.push(
      draft.dimension === 'category'
        ? {
            kind: 'category-invalid',
            message: 'La categoría es un número entero mayor que 0.',
          }
        : {
            kind: 'position-invalid',
            message: 'La posición es arquero, defensa, ala o center.',
          },
    )
  } else if (
    siblings.some(
      (sibling) =>
        sibling.id !== editingId &&
        sibling.dimension === draft.dimension &&
        sibling.matchValue === value,
    )
  ) {
    problems.push({
      kind: 'duplicate',
      message: `Ya hay un cupo para ${ruleLabel({ dimension: draft.dimension, matchValue: value }).toLowerCase()}: editalo en lugar de sumar otro.`,
    })
  }

  const min = parseCount(draft.minCount)
  const max = parseCount(draft.maxCount)

  if (min === 'invalid')
    problems.push({
      kind: 'min-invalid',
      message: 'El mínimo tiene que ser un número entero mayor que 0.',
    })
  if (max === 'invalid')
    problems.push({
      kind: 'max-invalid',
      message: 'El máximo tiene que ser un número entero mayor que 0.',
    })
  if (min === null && max === null)
    problems.push({
      kind: 'bound-missing',
      message: 'Poné un mínimo, un máximo o los dos.',
    })
  if (typeof min === 'number' && typeof max === 'number' && min > max)
    problems.push({
      kind: 'min-above-max',
      message: 'El mínimo no puede ser mayor que el máximo.',
    })

  return problems
}

/** The columns a rule writes; the owner is set by the query, not the form. */
export type QuotaRuleRow = {
  dimension: QuotaDimension
  match_value: string
  min_count: number | null
  max_count: number | null
}

/** The draft as a row, or null when the table would refuse it. */
export function ruleRow(
  draft: QuotaRuleDraft,
  siblings: readonly QuotaRuleRecord[],
  editingId: string | null,
): QuotaRuleRow | null {
  const value = canonicalValue(draft)
  if (value === null || ruleProblems(draft, siblings, editingId).length > 0)
    return null

  const min = parseCount(draft.minCount)
  const max = parseCount(draft.maxCount)
  return {
    dimension: draft.dimension,
    match_value: value,
    min_count: typeof min === 'number' ? min : null,
    max_count: typeof max === 'number' ? max : null,
  }
}

/** «Categoría 1: entre 8 y 12 · Defensa: hasta 16», or null with no rules. */
export function rulesSummary(rules: readonly QuotaRuleRecord[]): string | null {
  if (rules.length === 0) return null
  return sortedRules(rules)
    .map((rule) => `${ruleLabel(rule)}: ${boundsLabel(rule)}`)
    .join(' · ')
}

/** In the order the operator added them. */
export function sortedRules<R extends QuotaRuleRecord>(
  rules: readonly R[],
): R[] {
  return [...rules].sort(
    (a, b) =>
      a.sortOrder - b.sortOrder ||
      ruleLabel(a).localeCompare(ruleLabel(b), 'es'),
  )
}

/**
 * What is legal and cannot all be met. Only categories are added up: a person
 * has one category, so category minimums above the total cannot all be met,
 * while a person may declare two positions and count toward both.
 */
export function rulesWarnings(
  totalPlayers: number | null,
  rules: readonly QuotaRule[],
): string[] {
  if (totalPlayers === null) return []
  const floors = rules
    .filter((rule) => rule.dimension === 'category')
    .reduce((sum, rule) => sum + (rule.minCount ?? 0), 0)

  return floors > totalPlayers
    ? [
        `Los mínimos por categoría suman ${floors} y el torneo tiene ${totalPlayers} jugadores en total: no se pueden cumplir todos a la vez.`,
      ]
    : []
}
