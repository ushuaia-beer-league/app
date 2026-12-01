import {
  callProblems,
  callRow,
  callTransitions,
  callWarnings,
  draftFromCall,
  emptyCallDraft,
  sortedCalls,
  type TournamentCallDraft,
  type TournamentCallRecord,
} from './tournamentCallsDraft'

const draft = (
  overrides: Partial<TournamentCallDraft> = {},
): TournamentCallDraft => ({
  ...emptyCallDraft(),
  name: 'Beer League Invierno',
  ...overrides,
})

const record = (
  overrides: Partial<TournamentCallRecord> = {},
): TournamentCallRecord => ({
  id: 'call-1',
  name: 'Beer League Invierno',
  competitionKey: 'beer',
  seasonId: null,
  startsOn: '2027-03-06',
  venue: 'bahia',
  venueNote: null,
  status: 'draft',
  registrationClosesOn: null,
  createdAt: '2026-11-30T12:00:00Z',
  totalPlayers: null,
  teamCount: null,
  substituteGoalkeepersPerTeam: 1,
  gender: null,
  depositCents: null,
  totalFeeCents: null,
  ...overrides,
})

/** What a call with no structure typed writes: gaps, and one substitute keeper. */
const NO_STRUCTURE = {
  total_players: null,
  team_count: null,
  substitute_goalkeepers_per_team: 1,
  gender: null,
  deposit_cents: null,
  total_fee_cents: null,
}

const kinds = (value: TournamentCallDraft) =>
  callProblems(value).map((problem) => problem.kind)

describe('callProblems', () => {
  it('accepts a call with only a name: date and place can come later', () => {
    expect(callProblems(draft())).toEqual([])
  })

  it('wants a name, and a name made of spaces is no name', () => {
    expect(kinds(draft({ name: '' }))).toEqual(['name-missing'])
    expect(kinds(draft({ name: '    ' }))).toEqual(['name-missing'])
  })

  it('refuses a name longer than the database keeps', () => {
    expect(kinds(draft({ name: 'x'.repeat(120) }))).toEqual([])
    expect(kinds(draft({ name: 'x'.repeat(121) }))).toEqual(['name-too-long'])
  })

  it('refuses a place note longer than the database keeps', () => {
    expect(kinds(draft({ venueNote: 'x'.repeat(200) }))).toEqual([])
    expect(kinds(draft({ venueNote: 'x'.repeat(201) }))).toEqual([
      'venue-note-too-long',
    ])
  })

  it('refuses a date outside the range the database accepts', () => {
    expect(kinds(draft({ startsOn: '2023-01-01' }))).toEqual([])
    expect(kinds(draft({ startsOn: '2100-12-31' }))).toEqual([])
    expect(kinds(draft({ startsOn: '2022-12-31' }))).toEqual([
      'starts-on-invalid',
    ])
    expect(kinds(draft({ registrationClosesOn: '20277-01-01' }))).toEqual([
      'registration-closes-on-invalid',
    ])
    expect(kinds(draft({ startsOn: '2027-02-31' }))).toEqual([
      'starts-on-invalid',
    ])
  })
})

describe('callWarnings', () => {
  it('says so when registration closes after the first night, and refuses nothing', () => {
    // The league never said registration must close first, so the panel
    // warns and saves: a constraint the sources only imply is not encoded.
    const late = draft({
      startsOn: '2027-03-06',
      registrationClosesOn: '2027-03-10',
    })

    expect(callWarnings(late)).toHaveLength(1)
    expect(callProblems(late)).toEqual([])
  })

  it('has nothing to say when either date is missing or in order', () => {
    expect(callWarnings(draft({ registrationClosesOn: '2027-03-10' }))).toEqual(
      [],
    )
    expect(
      callWarnings(
        draft({ startsOn: '2027-03-06', registrationClosesOn: '2027-03-06' }),
      ),
    ).toEqual([])
  })
})

describe('callRow', () => {
  it('trims the text and turns every empty field into a gap', () => {
    expect(callRow(draft({ name: '  Torneo de Verano  ' }))).toEqual({
      name: 'Torneo de Verano',
      competition_key: null,
      starts_on: null,
      venue: null,
      venue_note: null,
      registration_closes_on: null,
      ...NO_STRUCTURE,
    })
  })

  it('carries every field the form owns, and never the status', () => {
    const row = callRow(
      draft({
        competitionKey: 'wubl',
        startsOn: '2027-03-06',
        venue: 'poli',
        venueNote: ' Vestuario 2 ',
        registrationClosesOn: '2027-02-20',
      }),
    )

    expect(row).toEqual({
      name: 'Beer League Invierno',
      competition_key: 'wubl',
      starts_on: '2027-03-06',
      venue: 'poli',
      venue_note: 'Vestuario 2',
      registration_closes_on: '2027-02-20',
      ...NO_STRUCTURE,
    })
    expect(row).not.toHaveProperty('status')
  })

  it('refuses to build a row the database would refuse', () => {
    expect(callRow(draft({ name: ' ' }))).toBeNull()
  })

  it('round-trips a saved call through the form', () => {
    const saved = record({ venueNote: 'Pista de la escuela' })

    expect(callRow(draftFromCall(saved))).toEqual({
      name: saved.name,
      competition_key: 'beer',
      starts_on: '2027-03-06',
      venue: 'bahia',
      venue_note: 'Pista de la escuela',
      registration_closes_on: null,
      ...NO_STRUCTURE,
    })
  })

  it('round-trips the structure and the money, cents included', () => {
    const saved = record({
      totalPlayers: 48,
      teamCount: 4,
      substituteGoalkeepersPerTeam: 0,
      gender: 'women',
      depositCents: 1500050,
      totalFeeCents: 6000000,
    })

    expect(callRow(draftFromCall(saved))).toMatchObject({
      total_players: 48,
      team_count: 4,
      substitute_goalkeepers_per_team: 0,
      gender: 'women',
      deposit_cents: 1500050,
      total_fee_cents: 6000000,
    })
  })

  it('refuses a row whose structure the database would refuse', () => {
    const bad = draft({
      structure: { ...emptyCallDraft().structure, teamCount: '0' },
    })

    expect(kinds(bad)).toEqual(['team-count-invalid'])
    expect(callRow(bad)).toBeNull()
  })

  it('passes the structure warnings along with its own', () => {
    const odd = draft({
      startsOn: '2027-03-06',
      registrationClosesOn: '2027-03-10',
      structure: {
        ...emptyCallDraft().structure,
        totalPlayers: '3',
        teamCount: '4',
      },
    })

    expect(callWarnings(odd)).toHaveLength(2)
    expect(callProblems(odd)).toEqual([])
  })
})

describe('callTransitions', () => {
  const targets = (status: TournamentCallRecord['status']) =>
    callTransitions(status).map((transition) => transition.to)

  it('publishes a draft, and offers nothing else that would expose it', () => {
    expect(targets('draft')).toEqual(['open'])
  })

  it('closes, starts or cancels an open call', () => {
    expect(targets('open')).toEqual(['closed', 'started', 'cancelled'])
  })

  it('reopens, starts or cancels a closed call', () => {
    expect(targets('closed')).toEqual(['open', 'started', 'cancelled'])
  })

  it('only finishes a running tournament', () => {
    expect(targets('started')).toEqual(['finished'])
  })

  it('offers nothing once a call is finished or cancelled', () => {
    expect(targets('finished')).toEqual([])
    expect(targets('cancelled')).toEqual([])
  })

  it('asks before the two steps that change what the home says', () => {
    const confirmed = (status: TournamentCallRecord['status']) =>
      callTransitions(status)
        .filter((transition) => transition.confirm !== undefined)
        .map((transition) => transition.to)

    expect(confirmed('draft')).toEqual(['open'])
    expect(confirmed('open')).toEqual(['cancelled'])
  })
})

describe('sortedCalls', () => {
  it('lists by state, then soonest first with the undated last', () => {
    const calls = [
      record({ id: 'c', status: 'cancelled' }),
      record({ id: 'b', status: 'open', startsOn: null }),
      record({ id: 'a', status: 'open', startsOn: '2027-03-01' }),
      record({ id: 'd', status: 'draft' }),
    ]

    expect(sortedCalls(calls).map((call) => call.id)).toEqual([
      'd',
      'a',
      'b',
      'c',
    ])
    // The list it was handed stays as it was.
    expect(calls.map((call) => call.id)).toEqual(['c', 'b', 'a', 'd'])
  })
})
