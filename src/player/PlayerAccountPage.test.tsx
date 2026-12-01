import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PlayerAccountPage } from './PlayerAccountPage'
import * as accounts from './playerAccounts'
import * as history from './playerHistory'
import * as statements from './membershipQueries'
import { useLeagueSession } from '../hooks/useLeagueSession'

vi.mock('../hooks/useLeagueSession')
vi.mock('./playerAccounts', async (load) => ({
  ...(await load<typeof accounts>()),
  loadPlayerAccount: vi.fn(),
  registerPlayer: vi.fn(),
  loadPlayerCatalog: vi.fn(),
  requestPlayerLink: vi.fn(),
}))
vi.mock('./playerHistory')
vi.mock('./memberDirectoryQueries', () => ({
  hasPlayerRegistration: vi.fn().mockResolvedValue(true),
}))
vi.mock('./membershipQueries', () => ({
  loadMembershipStatements: vi.fn().mockResolvedValue([]),
}))
vi.mock('./avatarQueries', () => ({
  loadMyAvatar: vi.fn().mockResolvedValue(null),
  loadAvatarCatalogue: vi.fn().mockResolvedValue([]),
}))

const candidate = {
  id: 'player',
  full_name: 'Pérez, Ana',
  active: true,
  team_players: [],
}
const account = {
  user_id: 'account',
  player_id: null,
  username: 'anaperez',
  full_name: 'Ana Pérez',
  created_at: '2026-11-26T00:00:00Z',
}

function renderAccount() {
  return render(
    <MemoryRouter initialEntries={['/mi-cuenta']}>
      <PlayerAccountPage />
    </MemoryRouter>,
  )
}

function fillRegistrationDetails(
  positions: readonly string[] = ['Center', 'Defensa'],
  role: 'Jugador' | 'Suplente' | null = 'Jugador',
) {
  for (const [label, value] of [
    ['Documento', '99999999'],
    ['Fecha de nacimiento', '2000-01-01'],
    ['Teléfono', '+54 2901 555555'],
    ['Nivel deportivo', 'principiante'],
    ['Torneo en el que participás', 'beer'],
    ['¿Ya sos socio activo de la liga?', 'yes'],
  ] as const) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  }
  for (const position of positions) {
    fireEvent.click(screen.getByRole('checkbox', { name: position }))
  }
  if (role) fireEvent.click(screen.getByRole('radio', { name: role }))
}

describe('the player account', () => {
  const signIn = vi.fn()
  const signOut = vi.fn()
  const retry = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useLeagueSession).mockReturnValue({
      status: {
        state: 'signed-in',
        session: { user: { id: 'account' } },
      } as ReturnType<typeof useLeagueSession>['status'],
      signIn,
      signOut,
      retry,
      error: null,
    })
    vi.mocked(accounts.loadPlayerAccount).mockResolvedValue({
      account: null,
      request: null,
    })
    vi.mocked(accounts.loadPlayerCatalog).mockResolvedValue([candidate])
  })

  it('opens Google sign-in from the player page', () => {
    vi.mocked(useLeagueSession).mockReturnValue({
      status: { state: 'signed-out' },
      signIn,
      signOut,
      retry,
      error: null,
    })
    renderAccount()

    fireEvent.click(screen.getByRole('button', { name: 'Ingresar con Google' }))

    expect(signIn).toHaveBeenCalledOnce()
    expect(useLeagueSession).toHaveBeenCalledWith('mi-cuenta')
  })

  it('registers, suggests the existing player and waits for approval', async () => {
    vi.mocked(accounts.loadPlayerAccount)
      .mockResolvedValueOnce({ account: null, request: null })
      .mockResolvedValueOnce({ account, request: null })
      .mockResolvedValue({
        account,
        request: {
          id: 'request',
          user_id: 'account',
          player_id: candidate.id,
          status: 'pending',
          player: candidate,
        },
      })
    renderAccount()

    fireEvent.change(await screen.findByLabelText('Nombre completo'), {
      target: { value: 'Ana Pérez' },
    })
    fireEvent.change(screen.getByLabelText('Nombre de usuario'), {
      target: { value: 'AnaPerez' },
    })
    fillRegistrationDetails()
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Pérez, Ana' }))
    fireEvent.click(screen.getByRole('button', { name: 'Esta ficha es mía' }))

    expect(accounts.registerPlayer).toHaveBeenCalledWith(
      'account',
      'anaperez',
      'Ana Pérez',
      {
        document: '99999999',
        birthDate: '2000-01-01',
        phone: '+54 2901 555555',
        position: 'defensa,center',
        sportLevel: 'principiante',
        tournament: 'beer',
        declaredMember: true,
        registrationRole: 'player',
        substituteIfFull: false,
        wantsReferee: false,
        wantsTable: false,
      },
    )
    expect(accounts.requestPlayerLink).toHaveBeenCalledWith('player')
    expect(
      await screen.findByRole('heading', { name: 'Solicitud pendiente' }),
    ).toBeVisible()
    expect(history.loadPlayerHistory).not.toHaveBeenCalled()
  })

  it('lets an admin link a player who skipped claiming and shows the correct history', async () => {
    vi.mocked(accounts.loadPlayerAccount)
      .mockResolvedValueOnce({ account, request: null })
      .mockResolvedValue({
        account: { ...account, player_id: 'player' },
        request: null,
      })
    vi.mocked(history.loadPlayerSeasons).mockResolvedValue({
      player: { full_name: candidate.full_name, position: null, level: null },
      competitions: [
        { key: 'beer', name: 'Beer League' },
        { key: 'wubl', name: 'WUBL' },
      ],
      seasons: [
        { id: 'old', year: 2025, status: 'closed' },
        { id: 'season', year: 2026, status: 'active' },
      ],
    })
    vi.mocked(history.loadPlayerHistory).mockResolvedValue({
      rosters: [],
      goalEvents: [],
      goalieLines: [],
      games: [],
      upcoming: [],
      statistics: {
        scoring: { goals: 8, assists: 5, points: 13 },
        goalie: null,
      },
    })
    renderAccount()

    fireEvent.click(
      await screen.findByRole('button', { name: 'Seguir sin vincular' }),
    )
    expect(accounts.requestPlayerLink).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar estado' }))

    expect(await screen.findByText('8')).toBeVisible()
    expect(screen.queryByText('Cuenta corriente')).not.toBeInTheDocument()
    expect(statements.loadMembershipStatements).not.toHaveBeenCalled()
    expect(history.loadPlayerHistory).toHaveBeenCalledWith(
      'player',
      'season',
      'beer',
    )
    fireEvent.change(screen.getByLabelText('Competencia'), {
      target: { value: 'wubl' },
    })
    await waitFor(() =>
      expect(history.loadPlayerHistory).toHaveBeenCalledWith(
        'player',
        'season',
        'wubl',
      ),
    )
  })

  it('keeps the registration form up when a username is already taken', async () => {
    vi.mocked(accounts.registerPlayer).mockRejectedValue({ code: '23505' })
    renderAccount()

    fireEvent.change(await screen.findByLabelText('Nombre completo'), {
      target: { value: 'Ana Pérez' },
    })
    fireEvent.change(screen.getByLabelText('Nombre de usuario'), {
      target: { value: 'anaperez' },
    })
    fillRegistrationDetails()
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ese nombre de usuario ya está en uso.',
    )
    expect(screen.getByLabelText('Nombre de usuario')).toHaveValue('anaperez')
  })

  it('heads the account with its initials when no avatar was chosen', async () => {
    vi.mocked(accounts.loadPlayerAccount).mockResolvedValue({
      account,
      request: null,
    })
    renderAccount()

    expect(
      await screen.findByRole('heading', { name: 'Ana Pérez' }),
    ).toBeVisible()
    expect(screen.getByText('@anaperez')).toBeVisible()
    expect(screen.getByText('AP')).toHaveAttribute('aria-hidden', 'true')
    expect(
      await screen.findByRole('button', { name: 'Cambiar avatar' }),
    ).toBeEnabled()
  })

  it('can recover from a failed profile read', async () => {
    vi.mocked(accounts.loadPlayerAccount).mockRejectedValueOnce(
      new Error('offline'),
    )
    renderAccount()
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))
    expect(
      await screen.findByRole('heading', { name: 'Creá tu cuenta' }),
    ).toBeVisible()
  })
})

describe('the registration positions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useLeagueSession).mockReturnValue({
      status: {
        state: 'signed-in',
        session: { user: { id: 'account' } },
      } as ReturnType<typeof useLeagueSession>['status'],
      signIn: vi.fn(),
      signOut: vi.fn(),
      retry: vi.fn(),
      error: null,
    })
    vi.mocked(accounts.loadPlayerAccount).mockResolvedValue({
      account: null,
      request: null,
    })
  })

  async function fillIdentity() {
    fireEvent.change(await screen.findByLabelText('Nombre completo'), {
      target: { value: 'Ana Pérez' },
    })
    fireEvent.change(screen.getByLabelText('Nombre de usuario'), {
      target: { value: 'anaperez' },
    })
  }

  it('blocks a third position once two are ticked, and frees it on untick', async () => {
    renderAccount()
    await fillIdentity()
    fillRegistrationDetails(['Arquero', 'Ala'])

    expect(screen.getByRole('checkbox', { name: 'Defensa' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Center' })).toBeDisabled()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ala' }))
    expect(screen.getByRole('checkbox', { name: 'Center' })).toBeEnabled()
  })

  it('refuses to register without a position', async () => {
    renderAccount()
    await fillIdentity()
    fillRegistrationDetails([])
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(
      await screen.findByText('Completá todos los datos del registro.'),
    ).toBeVisible()
    expect(accounts.registerPlayer).not.toHaveBeenCalled()
  })
})

describe('the registration role', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(useLeagueSession).mockReturnValue({
      status: {
        state: 'signed-in',
        session: { user: { id: 'account' } },
      } as ReturnType<typeof useLeagueSession>['status'],
      signIn: vi.fn(),
      signOut: vi.fn(),
      retry: vi.fn(),
      error: null,
    })
    vi.mocked(accounts.loadPlayerAccount).mockResolvedValue({
      account: null,
      request: null,
    })
  })

  async function fillIdentity() {
    fireEvent.change(await screen.findByLabelText('Nombre completo'), {
      target: { value: 'Ana Pérez' },
    })
    fireEvent.change(screen.getByLabelText('Nombre de usuario'), {
      target: { value: 'anaperez' },
    })
  }

  const fallback = 'Si no hay cupo, quiero quedar como suplente'

  it('refuses to register without choosing player or substitute', async () => {
    renderAccount()
    await fillIdentity()
    fillRegistrationDetails(undefined, null)
    fireEvent.submit(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(
      await screen.findByText('Completá todos los datos del registro.'),
    ).toBeVisible()
    expect(accounts.registerPlayer).not.toHaveBeenCalled()
  })

  it('offers the substitute fallback only to a player', async () => {
    renderAccount()
    await fillIdentity()
    expect(
      screen.queryByRole('checkbox', { name: fallback }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Jugador' }))
    expect(screen.getByRole('checkbox', { name: fallback })).toBeVisible()

    fireEvent.click(screen.getByRole('radio', { name: 'Suplente' }))
    expect(
      screen.queryByRole('checkbox', { name: fallback }),
    ).not.toBeInTheDocument()
  })

  it('sends both helper choices and the fallback of a player', async () => {
    renderAccount()
    await fillIdentity()
    fillRegistrationDetails()
    fireEvent.click(screen.getByRole('checkbox', { name: fallback }))
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Quiero ser árbitro' }),
    )
    fireEvent.click(screen.getByRole('checkbox', { name: 'Quiero ser mesa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    await waitFor(() =>
      expect(accounts.registerPlayer).toHaveBeenCalledWith(
        'account',
        'anaperez',
        'Ana Pérez',
        expect.objectContaining({
          registrationRole: 'player',
          substituteIfFull: true,
          wantsReferee: true,
          wantsTable: true,
        }),
      ),
    )
  })

  it('drops the fallback when a player switches to substitute', async () => {
    renderAccount()
    await fillIdentity()
    fillRegistrationDetails()
    fireEvent.click(screen.getByRole('checkbox', { name: fallback }))
    fireEvent.click(screen.getByRole('radio', { name: 'Suplente' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Quiero ser mesa' }))
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    await waitFor(() =>
      expect(accounts.registerPlayer).toHaveBeenCalledWith(
        'account',
        'anaperez',
        'Ana Pérez',
        expect.objectContaining({
          registrationRole: 'substitute',
          substituteIfFull: false,
          wantsReferee: false,
          wantsTable: true,
        }),
      ),
    )
  })
})
