import {
  channelDetail,
  channelKind,
  friendlyChannelLabel,
  loadUpcomingTournaments,
} from './public-content'
import { getSupabaseClient } from './supabase-client'

vi.mock('./supabase-client', () => ({ getSupabaseClient: vi.fn() }))

/** A client whose one query answers what the test says, and records the ask. */
function clientAnswering(answer: unknown) {
  const inStatus = vi.fn(() =>
    answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer),
  )
  const select = vi.fn(() => ({ in: inStatus }))
  const from = vi.fn(() => ({ select }))
  vi.mocked(getSupabaseClient).mockResolvedValue({ from } as never)
  return { from, select, inStatus }
}

const OPEN_ROW = {
  id: 'call-1',
  name: 'Beer League 2027',
  competition_key: 'beer',
  starts_on: '2027-03-06',
  venue: 'bahia',
  venue_note: null,
  status: 'open',
  registration_closes_on: '2027-02-20',
  gender: 'mixed',
  total_players: 48,
  deposit_cents: 1500000,
}

describe('loadUpcomingTournaments', () => {
  afterEach(() => {
    vi.mocked(getSupabaseClient).mockReset()
  })

  it("reads the calls and hands them over in the site's own shape", async () => {
    const { from, inStatus } = clientAnswering({
      data: [OPEN_ROW],
      error: null,
    })

    expect(await loadUpcomingTournaments()).toEqual([
      {
        id: 'call-1',
        name: 'Beer League 2027',
        competitionKey: 'beer',
        startsOn: '2027-03-06',
        venue: 'bahia',
        venueNote: null,
        status: 'open',
        registrationClosesOn: '2027-02-20',
        gender: 'mixed',
        totalPlayers: 48,
        depositCents: 1500000,
      },
    ])
    expect(from).toHaveBeenCalledWith('tournament_calls')
    // A general administrator may read drafts, so the ask itself names the
    // statuses the home announces instead of trusting row level security alone.
    expect(inStatus).toHaveBeenCalledWith('status', [
      'open',
      'closed',
      'started',
    ])
  })

  it('keeps a place the league wrote and drops a venue it does not know', async () => {
    clientAnswering({
      data: [
        {
          ...OPEN_ROW,
          competition_key: 'milkshake',
          venue: 'andorra',
          venue_note: 'Pista de la escuela',
        },
      ],
      error: null,
    })

    expect(await loadUpcomingTournaments()).toMatchObject([
      { competitionKey: null, venue: null, venueNote: 'Pista de la escuela' },
    ])
  })

  it('asks for the conditions the home shows and leaves the panel’s out', async () => {
    const { select } = clientAnswering({ data: [OPEN_ROW], error: null })
    await loadUpcomingTournaments()

    for (const shown of ['gender', 'total_players', 'deposit_cents'])
      expect(select).toHaveBeenCalledWith(expect.stringContaining(shown))
    for (const internal of [
      'team_count',
      'substitute_goalkeepers_per_team',
      'total_fee_cents',
    ])
      expect(select).not.toHaveBeenCalledWith(expect.stringContaining(internal))
  })

  it('reads a gender condition it does not know as not said, and keeps the gaps', async () => {
    clientAnswering({
      data: [
        {
          ...OPEN_ROW,
          gender: 'men',
          total_players: null,
          deposit_cents: null,
        },
      ],
      error: null,
    })

    expect(await loadUpcomingTournaments()).toMatchObject([
      { gender: null, totalPlayers: null, depositCents: null },
    ])
  })

  it('skips a row whose status the site does not know', async () => {
    clientAnswering({
      data: [OPEN_ROW, { ...OPEN_ROW, id: 'call-2', status: 'published' }],
      error: null,
    })

    expect((await loadUpcomingTournaments()).map((call) => call.id)).toEqual([
      'call-1',
    ])
  })

  it("answers nothing when Supabase is not configured, so the home is today's", async () => {
    vi.mocked(getSupabaseClient).mockResolvedValue(null)

    expect(await loadUpcomingTournaments()).toEqual([])
  })

  it('answers nothing when the database refuses or is asleep', async () => {
    clientAnswering({ data: null, error: { message: 'paused' } })
    expect(await loadUpcomingTournaments()).toEqual([])

    clientAnswering(new Error('network down'))
    expect(await loadUpcomingTournaments()).toEqual([])
  })
})

describe('friendlyChannelLabel', () => {
  it('leaves a real name alone', () => {
    expect(friendlyChannelLabel('Instagram', 'https://instagram.com/ubl')).toBe(
      'Instagram',
    )
  })

  it('names the platform when the label is its own address', () => {
    // The first thing an operator did: paste the address into both fields. The
    // page must not print HTTPS://WWW.INSTAGRAM.COM/... as a name.
    expect(
      friendlyChannelLabel(
        'https://www.instagram.com/ushuaiabeerleague/',
        'https://www.instagram.com/ushuaiabeerleague/',
      ),
    ).toBe('Instagram')
  })

  it('shows the address itself for a mail channel', () => {
    expect(
      friendlyChannelLabel(
        'mailto:ushuaiabl@gmail.com',
        'mailto:ushuaiabl@gmail.com',
      ),
    ).toBe('ushuaiabl@gmail.com')
  })

  it('falls back to the hostname for a place it does not know', () => {
    expect(
      friendlyChannelLabel(
        'https://tierradelfuego.gob.ar/x',
        'https://tierradelfuego.gob.ar/x',
      ),
    ).toBe('tierradelfuego.gob.ar')
  })
})

describe('channelKind', () => {
  it('recognises the destinations the site draws icons for', () => {
    // The first Instagram row shipped wearing two beer mugs: the icon comes
    // from the address, never from whatever emoji an operator typed.
    expect(channelKind('https://www.instagram.com/ushuaiabeerleague/')).toBe(
      'instagram',
    )
    expect(channelKind('mailto:liga@example.com')).toBe('mail')
    expect(channelKind('https://wa.me/15550100')).toBe('whatsapp')
    expect(channelKind('https://facebook.com/ubl')).toBe('facebook')
  })

  it('answers null for anything it does not recognise', () => {
    expect(channelKind('https://ubl.com.ar/fotos')).toBeNull()
    expect(channelKind('not a url at all')).toBeNull()
  })
})

describe('channelDetail', () => {
  it('shows the handle for a profile and the address for a mail', () => {
    // "Instagram" alone does not say which account; the card prints it.
    expect(channelDetail('https://www.instagram.com/ushuaiabeerleague/')).toBe(
      '@ushuaiabeerleague',
    )
    expect(channelDetail('mailto:liga@example.com')).toBe('liga@example.com')
  })

  it('shows the hostname for an ordinary link', () => {
    expect(channelDetail('https://www.example.com/algo')).toBe('example.com')
  })

  it('never prints the phone number a WhatsApp link carries', () => {
    expect(channelDetail('https://wa.me/15550100')).toBeNull()
  })

  it('answers nothing for an address it cannot parse', () => {
    expect(channelDetail('not a url at all')).toBeNull()
  })
})
