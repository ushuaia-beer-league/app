import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { App } from './App'
import { loadUpcomingTournaments } from './data/public-content'
import type { TournamentCall } from './utils/tournament-phase'

vi.mock('./data/public-content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./data/public-content')>()),
  loadUpcomingTournaments: vi.fn(),
}))

const OPEN_CALL: TournamentCall = {
  id: 'call-1',
  name: 'Beer League Invierno',
  competitionKey: 'beer',
  // Far enough ahead that the test does not expire with the calendar.
  startsOn: '2090-03-06',
  venue: 'bahia',
  venueNote: null,
  status: 'open',
  registrationClosesOn: null,
  gender: null,
  totalPlayers: null,
  depositCents: null,
}

beforeEach(() => {
  // No published call, which is also what every failed load answers.
  vi.mocked(loadUpcomingTournaments).mockResolvedValue([])
})

describe('App', () => {
  it('renders the league name', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('heading', { name: 'Ushuaia Beer League' }),
    ).toBeVisible()
  })

  it('lays the page out with real landmarks and a single level-one heading', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getByRole('banner')).toBeVisible()
    expect(screen.getByRole('navigation')).toBeVisible()
    expect(screen.getByRole('main')).toBeVisible()
    expect(screen.getByRole('contentinfo')).toBeVisible()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('offers a way past the fixed navigation before anything else', () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    expect(
      screen.getByRole('link', { name: 'Saltar al contenido' }),
    ).toHaveAttribute('href', '#contenido')
  })

  it('renders one screen per address, and only that screen', () => {
    // The whole point of the split: the home page no longer carries the season, the
    // photographs and the sponsors underneath it. Somebody who wants the teams gets
    // the teams, not a scroll past everything else.
    const titlesAt = (path: string) => {
      const view = render(
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>,
      )
      const titles = screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent)
      view.unmount()
      return titles
    }

    expect(titlesAt('/')).toEqual(['Historia de la UBL', 'Sponsors'])
    expect(titlesAt('/fotos')).toEqual(['Fotos & Momentos'])
    expect(titlesAt('/contacto')).toEqual(['Contacto'])
  })

  it('shows the home page for an address nobody recognises', () => {
    // A "not found" on a site this size is a dead end a visitor cannot act on, and a
    // mistyped link is likelier than a page that existed and went away.
    render(
      <MemoryRouter initialEntries={['/no-existe']}>
        <App />
      </MemoryRouter>,
    )

    expect(screen.getAllByText('Historia de la UBL')[0]).toBeVisible()
  })

  it('leads with the coming tournaments once a call is published, and folds the season', async () => {
    vi.mocked(loadUpcomingTournaments).mockResolvedValue([
      OPEN_CALL,
      {
        ...OPEN_CALL,
        id: 'call-2',
        name: 'Torneo de Verano',
        competitionKey: null,
        startsOn: null,
        venue: null,
        venueNote: null,
      },
    ])
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    const upcoming = await screen.findByRole('region', {
      name: 'Próximos torneos',
    })
    const cards = within(upcoming).getAllByRole('listitem')
    expect(within(cards[0]!).getByRole('heading').textContent).toBe(
      'Beer League Invierno',
    )
    expect(within(cards[0]!).getByText('6 de marzo de 2090')).toBeVisible()
    expect(within(cards[0]!).getByText('Bahía')).toBeVisible()
    expect(within(cards[0]!).getByText('Inscripción abierta')).toBeVisible()
    // What the league has not fixed is said, not left blank.
    expect(within(cards[1]!).getByText('Fecha a confirmar')).toBeVisible()
    expect(within(cards[1]!).getByText('Lugar a confirmar')).toBeVisible()

    const previous = await screen.findByRole('region', {
      name: 'Torneos anteriores',
    })
    const bubble = await within(previous).findByRole('button', {
      name: /Temporada 2026/,
    })
    expect(bubble).toHaveAttribute('aria-expanded', 'false')
    expect(
      within(previous).queryByRole('link', { name: 'Posiciones' }),
    ).toBeNull()

    fireEvent.click(bubble)

    expect(bubble).toHaveAttribute('aria-expanded', 'true')
    // The season's pages keep the addresses they always had.
    expect(
      within(previous).getByRole('link', { name: 'Posiciones' }),
    ).toHaveAttribute('href', '/ligas/posiciones')
    expect(
      within(previous).getByRole('link', { name: 'Equipos' }),
    ).toHaveAttribute('href', '/equipos')

    fireEvent.click(bubble)
    expect(bubble).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps the season folded while the new tournament runs, with nothing to announce', async () => {
    vi.mocked(loadUpcomingTournaments).mockResolvedValue([
      { ...OPEN_CALL, status: 'started', startsOn: '2020-03-06' },
    ])
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('region', { name: 'Torneos anteriores' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('region', { name: 'Próximos torneos' }),
    ).toBeNull()
  })

  it('looks exactly as before when the only call was cancelled', async () => {
    vi.mocked(loadUpcomingTournaments).mockResolvedValue([
      { ...OPEN_CALL, status: 'cancelled' },
    ])
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    )

    await screen.findByRole('heading', { name: 'Historia de la UBL' })
    expect(vi.mocked(loadUpcomingTournaments)).toHaveBeenCalled()
    // Let the load settle, so the assertion is about its answer and not about
    // having looked before it arrived.
    await act(async () => {})
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual(['Historia de la UBL', 'Sponsors'])
  })
})
