import {
  isTournamentCallStatus,
  isTournamentVenue,
  tournamentPhase,
  type TournamentCall,
} from './tournament-phase'

const TODAY = '2026-11-30'

function call(overrides: Partial<TournamentCall>): TournamentCall {
  return {
    id: overrides.name ?? 'call',
    name: 'Beer League 2027',
    competitionKey: null,
    startsOn: null,
    venue: null,
    venueNote: null,
    status: 'open',
    registrationClosesOn: null,
    gender: null,
    totalPlayers: null,
    depositCents: null,
    ...overrides,
  }
}

describe('tournamentPhase', () => {
  it('leaves the site as it is with no calls at all', () => {
    expect(tournamentPhase([], TODAY)).toEqual({
      upcoming: [],
      collapsePrevious: false,
    })
  })

  it('announces an open call and folds the previous tournament away', () => {
    const open = call({ name: 'Beer League 2027', startsOn: '2027-03-06' })

    expect(tournamentPhase([open], TODAY)).toEqual({
      upcoming: [open],
      collapsePrevious: true,
    })
  })

  it('still announces a call that starts today', () => {
    const tonight = call({ startsOn: TODAY })

    expect(tournamentPhase([tonight], TODAY).upcoming).toEqual([tonight])
  })

  it('stops announcing a call whose start date has passed', () => {
    const yesterday = call({ startsOn: '2026-11-29' })

    expect(tournamentPhase([yesterday], TODAY)).toEqual({
      upcoming: [],
      collapsePrevious: false,
    })
  })

  it('announces a call with no date yet, after the dated ones', () => {
    // An unknown date is published as a gap, not hidden: the league announces
    // the tournament before it has fixed the first night.
    const undated = call({ name: 'Sin fecha' })
    const later = call({ name: 'Más tarde', startsOn: '2027-05-01' })
    const sooner = call({ name: 'Antes', startsOn: '2027-03-06' })

    expect(
      tournamentPhase([undated, later, sooner], TODAY).upcoming.map(
        (each) => each.name,
      ),
    ).toEqual(['Antes', 'Más tarde', 'Sin fecha'])
  })

  it('breaks a tie on the same day by name', () => {
    const women = call({ name: "Women's Beer League", startsOn: '2027-03-06' })
    const beer = call({ name: 'Beer League', startsOn: '2027-03-06' })

    expect(
      tournamentPhase([women, beer], TODAY).upcoming.map((each) => each.name),
    ).toEqual(['Beer League', "Women's Beer League"])
  })

  it('announces a closed call: registration ended, the tournament did not', () => {
    const closed = call({ status: 'closed', startsOn: '2027-03-06' })

    expect(tournamentPhase([closed], TODAY)).toEqual({
      upcoming: [closed],
      collapsePrevious: true,
    })
  })

  it('keeps the previous tournament folded while the new one is running', () => {
    // The owner's words: once a new tournament is running, the old one is an
    // option that was reduced. Its first night has passed, so it is no longer
    // "upcoming", and the fold must not spring back open.
    const running = call({ status: 'started', startsOn: '2026-11-01' })

    expect(tournamentPhase([running], TODAY)).toEqual({
      upcoming: [],
      collapsePrevious: true,
    })
  })

  it('never announces a cancelled call, and a cancelled call folds nothing', () => {
    const cancelled = call({ status: 'cancelled', startsOn: '2027-03-06' })

    expect(tournamentPhase([cancelled], TODAY)).toEqual({
      upcoming: [],
      collapsePrevious: false,
    })
  })

  it('folds nothing for a finished tournament', () => {
    const finished = call({ status: 'finished', startsOn: '2026-06-01' })

    expect(tournamentPhase([finished], TODAY)).toEqual({
      upcoming: [],
      collapsePrevious: false,
    })
  })

  it('never shows a draft, even if one reaches it', () => {
    // A general administrator browsing the public site may read drafts, so this
    // is the second of two layers, not a theoretical case.
    const draft = call({ status: 'draft', startsOn: '2027-03-06' })

    expect(tournamentPhase([draft], TODAY)).toEqual({
      upcoming: [],
      collapsePrevious: false,
    })
  })

  it('announces only what is live among a mix', () => {
    const live = call({ name: 'Live', startsOn: '2027-03-06' })
    const calls = [
      call({ name: 'Draft', status: 'draft' }),
      call({ name: 'Cancelled', status: 'cancelled' }),
      live,
      call({ name: 'Finished', status: 'finished' }),
    ]

    expect(tournamentPhase(calls, TODAY)).toEqual({
      upcoming: [live],
      collapsePrevious: true,
    })
  })

  it('does not reorder the list it was handed', () => {
    const calls = [
      call({ name: 'B', startsOn: '2027-05-01' }),
      call({ name: 'A', startsOn: '2027-03-01' }),
    ]
    tournamentPhase(calls, TODAY)

    expect(calls.map((each) => each.name)).toEqual(['B', 'A'])
  })
})

describe('the vocabularies', () => {
  it('accepts exactly the six statuses the database allows', () => {
    for (const status of [
      'draft',
      'open',
      'closed',
      'started',
      'finished',
      'cancelled',
    ]) {
      expect(isTournamentCallStatus(status)).toBe(true)
    }
    expect(isTournamentCallStatus('published')).toBe(false)
    expect(isTournamentCallStatus(null)).toBe(false)
  })

  it('accepts exactly the two cabeceras', () => {
    expect(isTournamentVenue('bahia')).toBe(true)
    expect(isTournamentVenue('poli')).toBe(true)
    expect(isTournamentVenue('andorra')).toBe(false)
    expect(isTournamentVenue(null)).toBe(false)
  })
})
