import {
  boundsLabel,
  draftFromRule,
  emptyRuleDraft,
  ruleLabel,
  ruleProblems,
  ruleRow,
  rulesSummary,
  rulesWarnings,
  sortedRules,
  type QuotaRuleDraft,
  type QuotaRuleRecord,
} from './quotaRulesDraft'

const draft = (overrides: Partial<QuotaRuleDraft> = {}): QuotaRuleDraft => ({
  ...emptyRuleDraft(),
  matchValue: '3',
  minCount: '2',
  ...overrides,
})

const record = (overrides: Partial<QuotaRuleRecord> = {}): QuotaRuleRecord => ({
  id: 'rule-1',
  callId: 'call-1',
  templateId: null,
  dimension: 'category',
  matchValue: '1',
  minCount: 4,
  maxCount: 8,
  sortOrder: 0,
  ...overrides,
})

const kinds = (
  value: QuotaRuleDraft,
  siblings: QuotaRuleRecord[] = [],
  editing: string | null = null,
) => ruleProblems(value, siblings, editing).map((problem) => problem.kind)

describe('ruleProblems', () => {
  it('accepts a floor, a ceiling, or both in order', () => {
    expect(kinds(draft())).toEqual([])
    expect(kinds(draft({ minCount: '', maxCount: '6' }))).toEqual([])
    expect(kinds(draft({ minCount: '6', maxCount: '6' }))).toEqual([])
  })

  it('refuses a minimum above the maximum', () => {
    expect(kinds(draft({ minCount: '5', maxCount: '4' }))).toEqual([
      'min-above-max',
    ])
  })

  it('wants at least one bound, each a whole number above zero', () => {
    expect(kinds(draft({ minCount: '' }))).toEqual(['bound-missing'])
    expect(kinds(draft({ minCount: '0' }))).toEqual(['min-invalid'])
    expect(kinds(draft({ minCount: '', maxCount: '-1' }))).toEqual([
      'max-invalid',
    ])
    expect(kinds(draft({ minCount: '1.5' }))).toEqual(['min-invalid'])
  })

  it('wants a value, a category above zero, and a position from the four', () => {
    expect(kinds(draft({ matchValue: ' ' }))).toEqual(['value-missing'])
    expect(kinds(draft({ matchValue: '0' }))).toEqual(['category-invalid'])
    expect(kinds(draft({ matchValue: 'A' }))).toEqual(['category-invalid'])
    expect(kinds(draft({ dimension: 'position', matchValue: '' }))).toEqual([
      'value-missing',
    ])
    expect(
      kinds(draft({ dimension: 'position', matchValue: 'delantero' })),
    ).toEqual(['position-invalid'])
    expect(
      kinds(draft({ dimension: 'position', matchValue: 'center' })),
    ).toEqual([])
  })

  it('refuses a second rule for the same category, however it is typed', () => {
    const siblings = [record({ matchValue: '3' })]

    expect(kinds(draft({ matchValue: '03' }), siblings)).toEqual(['duplicate'])
    // The rule being edited may keep its own value.
    expect(kinds(draft({ matchValue: '3' }), siblings, 'rule-1')).toEqual([])
    // A position named like nothing else is not a repeat of a category.
    expect(
      kinds(draft({ dimension: 'position', matchValue: 'ala' }), siblings),
    ).toEqual([])
  })
})

describe('ruleRow', () => {
  it('stores the canonical value and the bounds, gaps as null', () => {
    expect(ruleRow(draft({ matchValue: ' 03 ' }), [], null)).toEqual({
      dimension: 'category',
      match_value: '3',
      min_count: 2,
      max_count: null,
    })
  })

  it('builds no row the database would refuse', () => {
    expect(
      ruleRow(draft({ minCount: '9', maxCount: '1' }), [], null),
    ).toBeNull()
    expect(ruleRow(draft({ matchValue: '' }), [], null)).toBeNull()
  })

  it('round-trips a saved rule through the form', () => {
    const saved = record({ dimension: 'position', matchValue: 'defensa' })
    expect(ruleRow(draftFromRule(saved), [saved], saved.id)).toEqual({
      dimension: 'position',
      match_value: 'defensa',
      min_count: 4,
      max_count: 8,
    })
  })
})

describe('labels', () => {
  it('names the rule and its bounds the way the league says them', () => {
    expect(ruleLabel(record())).toBe('Categoría 1')
    expect(
      ruleLabel(record({ dimension: 'position', matchValue: 'ala' })),
    ).toBe('Ala')
    expect(boundsLabel(record())).toBe('entre 4 y 8')
    expect(boundsLabel(record({ maxCount: 4 }))).toBe('exactamente 4')
    expect(boundsLabel(record({ maxCount: null }))).toBe('al menos 4')
    expect(boundsLabel(record({ minCount: null }))).toBe('hasta 8')
  })

  it('summarises the rules in the order they were added, or says nothing', () => {
    expect(
      rulesSummary([
        record({
          id: 'b',
          sortOrder: 1,
          dimension: 'position',
          matchValue: 'center',
          minCount: null,
        }),
        record({ id: 'a', sortOrder: 0 }),
      ]),
    ).toBe('Categoría 1: entre 4 y 8 · Center: hasta 8')
    expect(rulesSummary([])).toBeNull()
  })

  it('sorts by the order added, then by name', () => {
    const rules = [
      record({ id: 'c', sortOrder: 1, matchValue: '2' }),
      record({ id: 'b', sortOrder: 0, matchValue: '9' }),
      record({ id: 'a', sortOrder: 0, matchValue: '1' }),
    ]
    expect(sortedRules(rules).map((rule) => rule.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('rulesWarnings', () => {
  it('warns when the category floors add up to more than the total', () => {
    const rules = [
      record({ minCount: 30 }),
      record({ matchValue: '2', minCount: 20 }),
    ]

    expect(rulesWarnings(48, rules)).toEqual([
      expect.stringMatching(/suman 50 y el torneo tiene 48 jugadores/),
    ])
    expect(rulesWarnings(50, rules)).toEqual([])
  })

  it('never adds up positions, because one person may count toward two', () => {
    const positions = [
      record({ dimension: 'position', matchValue: 'defensa', minCount: 30 }),
      record({ dimension: 'position', matchValue: 'center', minCount: 30 }),
    ]
    expect(rulesWarnings(48, positions)).toEqual([])
  })

  it('has nothing to compare against while the total is not set', () => {
    expect(rulesWarnings(null, [record({ minCount: 999 })])).toEqual([])
  })
})
