import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LanguageContext } from '../i18n/context'
import { translator } from '../i18n/language'
import type { TournamentCall } from '../utils/tournament-phase'
import { PreviousTournamentsSection } from './PreviousTournamentsSection'
import { UpcomingTournamentsSection } from './UpcomingTournamentsSection'

const CALL: TournamentCall = {
  id: 'call-1',
  name: 'Beer League Invierno',
  competitionKey: 'wubl',
  startsOn: '2027-03-06',
  venue: 'poli',
  venueNote: 'Vestuario 2',
  status: 'closed',
  registrationClosesOn: '2027-02-20',
  gender: 'women',
  totalPlayers: 32,
  depositCents: 1500000,
}

describe('UpcomingTournamentsSection', () => {
  it('says the cabecera and the league’s own note together', () => {
    render(<UpcomingTournamentsSection tournaments={[CALL]} />)

    expect(screen.getByText('Poli · Vestuario 2')).toBeVisible()
    expect(screen.getByText('Inscripción cerrada')).toBeVisible()
    expect(screen.getByText("Women's Beer League")).toBeVisible()
    expect(screen.getByText('20 de febrero de 2027')).toBeVisible()
  })

  it('prints a place written by hand exactly as written', () => {
    render(
      <UpcomingTournamentsSection
        tournaments={[{ ...CALL, venue: null, venueNote: 'Pista de Andorra' }]}
      />,
    )

    expect(screen.getByText('Pista de Andorra')).toBeVisible()
  })

  it('publishes the gender condition, the size and the deposit', () => {
    render(<UpcomingTournamentsSection tournaments={[CALL]} />)

    const fact = (label: string) =>
      within(screen.getByText(label).closest('div')!)
    expect(fact('Modalidad').getByText('Femenino')).toBeVisible()
    expect(fact('Cupo').getByText('32 jugadores')).toBeVisible()
    // The Argentine format the membership statements use.
    expect(fact('Seña').getByText(/^\$\s15\.000,00$/)).toBeVisible()
  })

  it('says the conditions in the visitor’s language', () => {
    render(
      <LanguageContext.Provider
        value={{ language: 'en', t: translator('en'), choose: () => {} }}
      >
        <UpcomingTournamentsSection
          tournaments={[{ ...CALL, gender: 'mixed' }]}
        />
      </LanguageContext.Provider>,
    )

    expect(screen.getByText('Format')).toBeVisible()
    expect(screen.getByText('Mixed')).toBeVisible()
    expect(screen.getByText('32 players')).toBeVisible()
    expect(screen.getByText('Deposit')).toBeVisible()
  })

  it('leaves out every condition the league has not set', () => {
    render(
      <UpcomingTournamentsSection
        tournaments={[
          { ...CALL, gender: null, totalPlayers: null, depositCents: null },
        ]}
      />,
    )

    expect(screen.queryByText('Modalidad')).toBeNull()
    expect(screen.queryByText('Cupo')).toBeNull()
    expect(screen.queryByText('Seña')).toBeNull()
    // The facts the league asked for stay, gaps and all.
    expect(screen.getByText('Comienza')).toBeVisible()
  })

  it('leaves the registration line out when the league gave no date', () => {
    render(
      <UpcomingTournamentsSection
        tournaments={[{ ...CALL, registrationClosesOn: null }]}
      />,
    )

    expect(screen.queryByText('Inscripción hasta')).toBeNull()
  })

  it('draws nothing at all with nothing to announce', () => {
    const { container } = render(
      <UpcomingTournamentsSection tournaments={[]} />,
    )

    expect(container).toBeEmptyDOMElement()
  })
})

describe('PreviousTournamentsSection', () => {
  it('waits for the season before drawing a box with no year in it', () => {
    const { container } = render(
      <MemoryRouter>
        <PreviousTournamentsSection />
      </MemoryRouter>,
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('ties the button to the panel it opens', () => {
    render(
      <MemoryRouter>
        <PreviousTournamentsSection season={2026} />
      </MemoryRouter>,
    )

    const bubble = screen.getByRole('button', { name: /Temporada 2026/ })
    const panel = document.getElementById(bubble.getAttribute('aria-controls')!)
    expect(panel).not.toBeNull()
    expect(panel).not.toBeVisible()
  })
})
