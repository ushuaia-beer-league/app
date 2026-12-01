import {
  callQuotaReport,
  quotaState,
  ruleMatches,
  type CallStructure,
  type QuotaParticipant,
  type QuotaRule,
} from './call-quotas'

const STRUCTURE: CallStructure = {
  totalPlayers: 6,
  teamCount: 2,
  substituteGoalkeepersPerTeam: 1,
}

const player = (
  category: number | null,
  positions: string[],
  role: QuotaParticipant['role'] = 'player',
): QuotaParticipant => ({ category, positions, role })

const rule = (overrides: Partial<QuotaRule>): QuotaRule => ({
  dimension: 'category',
  matchValue: '1',
  minCount: null,
  maxCount: null,
  ...overrides,
})

describe('quotaState', () => {
  it('is short below the floor, over above the ceiling, ok on both edges', () => {
    const bounds = { min: 2, max: 4 }
    expect(quotaState(1, bounds)).toBe('short')
    expect(quotaState(2, bounds)).toBe('ok')
    expect(quotaState(4, bounds)).toBe('ok')
    expect(quotaState(5, bounds)).toBe('over')
  })

  it('treats a missing bound as no limit on that side', () => {
    expect(quotaState(0, { min: null, max: 3 })).toBe('ok')
    expect(quotaState(99, { min: 2, max: null })).toBe('ok')
    expect(quotaState(0, { min: null, max: null })).toBe('ok')
  })

  it('reads zero people against a floor as short', () => {
    expect(quotaState(0, { min: 1, max: null })).toBe('short')
  })
})

describe('ruleMatches', () => {
  it('matches a category by its number, never a person without one', () => {
    const third = rule({ matchValue: '3' })
    expect(ruleMatches(third, player(3, ['ala']))).toBe(true)
    expect(ruleMatches(third, player(30, ['ala']))).toBe(false)
    expect(ruleMatches(third, player(null, ['ala']))).toBe(false)
  })

  it('matches a position among the one or two a person declared', () => {
    const center = rule({ dimension: 'position', matchValue: 'center' })
    expect(ruleMatches(center, player(1, ['defensa', 'center']))).toBe(true)
    expect(ruleMatches(center, player(1, ['defensa']))).toBe(false)
    expect(ruleMatches(center, player(1, []))).toBe(false)
  })
})

describe('callQuotaReport', () => {
  it('counts a two-position player toward both position rules', () => {
    const rules = [
      rule({ dimension: 'position', matchValue: 'defensa', minCount: 2 }),
      rule({ dimension: 'position', matchValue: 'center', maxCount: 1 }),
    ]
    const report = callQuotaReport(STRUCTURE, rules, [
      player(1, ['defensa', 'center']),
      player(2, ['center']),
    ])

    expect(report.rules.map(({ count, state }) => [count, state])).toEqual([
      [1, 'short'],
      [2, 'over'],
    ])
    // The rule objects come back as given, so a caller keeps its ids.
    expect(report.rules[0]?.rule).toBe(rules[0])
  })

  it('counts players, never substitutes, toward the quotas and the total', () => {
    const report = callQuotaReport(
      STRUCTURE,
      [rule({ matchValue: '1', minCount: 2, maxCount: 2 })],
      [
        player(1, ['ala']),
        player(1, ['ala'], 'substitute'),
        player(1, ['defensa'], 'substitute'),
      ],
    )

    expect(report.rules[0]).toMatchObject({ count: 1, state: 'short' })
    expect(report.total).toMatchObject({
      count: 1,
      state: 'short',
      bounds: { min: 6, max: 6 },
    })
  })

  it('is over the fixed total by one, and ok exactly on it', () => {
    const six = Array.from({ length: 6 }, () => player(1, ['ala']))

    expect(callQuotaReport(STRUCTURE, [], six).total.state).toBe('ok')
    expect(
      callQuotaReport(STRUCTURE, [], [...six, player(1, ['ala'])]).total,
    ).toMatchObject({ count: 7, state: 'over' })
  })

  it('needs one goalkeeper per team and allows the substitutes per team', () => {
    const report = callQuotaReport(
      STRUCTURE,
      [],
      [
        player(1, ['arquero']),
        player(2, ['arquero', 'defensa'], 'substitute'),
        player(2, ['arquero'], 'substitute'),
        player(3, ['arquero'], 'substitute'),
      ],
    )

    expect(report.goalkeepers).toMatchObject({
      count: 1,
      state: 'short',
      bounds: { min: 2, max: 2 },
    })
    expect(report.substituteGoalkeepers).toMatchObject({
      count: 3,
      state: 'over',
      bounds: { min: null, max: 2 },
    })
  })

  it('reads goalkeepers as ok when the teams are matched exactly', () => {
    const report = callQuotaReport(
      STRUCTURE,
      [],
      [player(1, ['arquero']), player(1, ['defensa', 'arquero'])],
    )

    expect(report.goalkeepers.state).toBe('ok')
    expect(report.substituteGoalkeepers).toMatchObject({
      count: 0,
      state: 'ok',
    })
  })

  it('allows no substitute goalkeeper when the league set zero per team', () => {
    const report = callQuotaReport(
      { ...STRUCTURE, substituteGoalkeepersPerTeam: 0 },
      [],
      [player(1, ['arquero'], 'substitute')],
    )

    expect(report.substituteGoalkeepers).toMatchObject({
      count: 1,
      state: 'over',
      bounds: { max: 0 },
    })
  })

  it('invents no shortage while the size and the teams are not set', () => {
    const report = callQuotaReport(
      { totalPlayers: null, teamCount: null, substituteGoalkeepersPerTeam: 1 },
      [],
      [player(1, ['arquero'], 'substitute'), player(1, ['ala'])],
    )

    expect(report.total).toMatchObject({ state: 'ok', bounds: { min: null } })
    expect(report.goalkeepers).toMatchObject({ count: 0, state: 'ok' })
    expect(report.substituteGoalkeepers).toMatchObject({
      state: 'ok',
      bounds: { max: null },
    })
  })

  it('counts the players no category rule can see', () => {
    const report = callQuotaReport(
      STRUCTURE,
      [rule({ minCount: 1 })],
      [
        player(null, ['ala']),
        player(null, ['ala'], 'substitute'),
        player(1, ['ala']),
      ],
    )

    expect(report.uncategorized).toBe(1)
    expect(report.rules[0]?.count).toBe(1)
  })

  it('answers every rule at zero, and the floors short, with nobody registered', () => {
    const report = callQuotaReport(
      STRUCTURE,
      [rule({ minCount: 1 }), rule({ matchValue: '2', maxCount: 3 })],
      [],
    )

    expect(report.rules.map(({ count, state }) => [count, state])).toEqual([
      [0, 'short'],
      [0, 'ok'],
    ])
    expect(report.total.state).toBe('short')
    expect(report.goalkeepers.state).toBe('short')
  })
})
