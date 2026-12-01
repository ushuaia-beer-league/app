import {
  draftFromStructure,
  emptyStructureDraft,
  parseCount,
  parsePesos,
  pesosFromCents,
  structureFacts,
  structureFromRow,
  structureProblems,
  structureRow,
  structureWarnings,
  type StructureDraft,
  type TournamentStructure,
} from './tournamentStructureDraft'

const draft = (overrides: Partial<StructureDraft> = {}): StructureDraft => ({
  ...emptyStructureDraft(),
  ...overrides,
})

const kinds = (value: StructureDraft) =>
  structureProblems(value).map((problem) => problem.kind)

const STRUCTURE: TournamentStructure = {
  totalPlayers: 48,
  teamCount: 4,
  substituteGoalkeepersPerTeam: 1,
  gender: 'mixed',
  depositCents: 1500000,
  totalFeeCents: 6000000,
}

describe('parseCount', () => {
  it('reads a whole number at or above the floor, and nothing for empty text', () => {
    expect(parseCount(' 12 ')).toBe(12)
    expect(parseCount('')).toBeNull()
    expect(parseCount('0', 0)).toBe(0)
  })

  it('refuses zero, negatives, fractions, words and what an integer cannot hold', () => {
    for (const text of ['0', '-1', '2.5', 'doce', '2147483648'])
      expect(parseCount(text), text).toBe('invalid')
    expect(parseCount('2147483647')).toBe(2147483647)
  })
})

describe('parsePesos', () => {
  it('reads pesos as cents, with a comma or a point as the decimal mark', () => {
    expect(parsePesos('15000')).toBe(1500000)
    expect(parsePesos('15000,5')).toBe(1500050)
    expect(parsePesos(' 15000.50 ')).toBe(1500050)
    expect(parsePesos('0,01')).toBe(1)
    expect(parsePesos('')).toBeNull()
  })

  it('refuses a thousands separator rather than guess what it meant', () => {
    expect(parsePesos('15.000')).toBe('invalid')
    expect(parsePesos('15.000,00')).toBe('invalid')
    expect(parsePesos('1.500.000')).toBe('invalid')
  })

  it('refuses zero, negatives, three decimals and more than an integer holds', () => {
    for (const text of ['0', '0,00', '-100', '10,555', '$100', '21474836,48'])
      expect(parsePesos(text), text).toBe('invalid')
    expect(parsePesos('21474836,47')).toBe(2147483647)
  })
})

describe('pesosFromCents', () => {
  it('shows whole pesos without decimals and keeps the cents otherwise', () => {
    expect(pesosFromCents(1500000)).toBe('15000')
    expect(pesosFromCents(1500050)).toBe('15000.50')
    expect(pesosFromCents(1)).toBe('0.01')
    expect(pesosFromCents(null)).toBe('')
  })
})

describe('structureProblems', () => {
  it('accepts a structure with nothing set but the substitute goalkeepers', () => {
    expect(structureProblems(draft())).toEqual([])
  })

  it('refuses every count the database refuses', () => {
    expect(
      kinds(
        draft({
          totalPlayers: '0',
          teamCount: '-2',
          substituteGoalkeepersPerTeam: '-1',
          deposit: '0',
          totalFee: 'mucho',
        }),
      ),
    ).toEqual([
      'total-players-invalid',
      'team-count-invalid',
      'substitute-goalkeepers-invalid',
      'deposit-invalid',
      'total-fee-invalid',
    ])
  })

  it('wants the substitute goalkeepers said, and zero is a legal answer', () => {
    expect(kinds(draft({ substituteGoalkeepersPerTeam: '' }))).toEqual([
      'substitute-goalkeepers-invalid',
    ])
    expect(kinds(draft({ substituteGoalkeepersPerTeam: '0' }))).toEqual([])
  })
})

describe('structureWarnings', () => {
  it('warns about more teams than players, and refuses nothing', () => {
    const odd = draft({ totalPlayers: '3', teamCount: '4' })
    expect(structureWarnings(odd)).toHaveLength(1)
    expect(structureProblems(odd)).toEqual([])
  })

  it('warns about a deposit larger than the total fee', () => {
    expect(
      structureWarnings(draft({ deposit: '70000', totalFee: '60000' })),
    ).toEqual([expect.stringMatching(/La seña es mayor que el costo total/)])
  })

  it('has nothing to say when the numbers are in order or missing', () => {
    expect(
      structureWarnings(
        draft({
          totalPlayers: '4',
          teamCount: '4',
          deposit: '60000',
          totalFee: '60000',
        }),
      ),
    ).toEqual([])
    expect(structureWarnings(draft({ teamCount: '4', deposit: '10' }))).toEqual(
      [],
    )
  })
})

describe('structureRow', () => {
  it('turns an untouched draft into gaps and one substitute goalkeeper', () => {
    expect(structureRow(draft())).toEqual({
      total_players: null,
      team_count: null,
      substitute_goalkeepers_per_team: 1,
      gender: null,
      deposit_cents: null,
      total_fee_cents: null,
    })
  })

  it('round-trips a saved structure through the form', () => {
    expect(structureRow(draftFromStructure(STRUCTURE))).toEqual({
      total_players: 48,
      team_count: 4,
      substitute_goalkeepers_per_team: 1,
      gender: 'mixed',
      deposit_cents: 1500000,
      total_fee_cents: 6000000,
    })
  })

  it('builds no row the database would refuse', () => {
    expect(structureRow(draft({ deposit: '-1' }))).toBeNull()
  })
})

describe('structureFromRow', () => {
  it('reads a gender it does not know as not said', () => {
    expect(
      structureFromRow({
        total_players: null,
        team_count: 2,
        substitute_goalkeepers_per_team: 0,
        gender: 'men',
        deposit_cents: null,
        total_fee_cents: null,
      }),
    ).toEqual({
      totalPlayers: null,
      teamCount: 2,
      substituteGoalkeepersPerTeam: 0,
      gender: null,
      depositCents: null,
      totalFeeCents: null,
    })
  })
})

describe('structureFacts', () => {
  it('says each set value once, in Spanish, with the amounts in pesos', () => {
    expect(structureFacts(STRUCTURE)).toEqual([
      '48 jugadores',
      '4 equipos',
      '1 arquero suplente por equipo',
      'Mixto',
      expect.stringMatching(/^Seña \$\s15\.000,00$/),
      expect.stringMatching(/^Costo total \$\s60\.000,00$/),
    ])
  })

  it('leaves out what is not set and says when no substitute goalkeeper is allowed', () => {
    expect(
      structureFacts({
        totalPlayers: 1,
        teamCount: 1,
        substituteGoalkeepersPerTeam: 0,
        gender: null,
        depositCents: null,
        totalFeeCents: null,
      }),
    ).toEqual(['1 jugador', '1 equipo', 'Sin arqueros suplentes'])
  })
})
