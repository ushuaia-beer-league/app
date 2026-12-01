import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MembershipStatementsScreen } from './MembershipStatementsScreen'
import * as accounts from '../player/playerAccounts'
import * as statements from '../player/membershipQueries'

vi.mock('../player/playerAccounts', async (load) => ({
  ...(await load<typeof accounts>()),
  loadPlayerCatalog: vi.fn(),
}))
vi.mock('../player/membershipQueries')

describe('membership statement assignment', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(statements.loadMembershipStatements).mockResolvedValue([
      {
        id: 'statement',
        season_year: 2026,
        competition_key: 'beer',
        source_row: 2,
        source_name: 'Ana Pérez',
        payments_cents: [6_000_000],
        balance_cents: null,
        player_id: null,
        visible_to: null,
      },
    ])
    vi.mocked(accounts.loadPlayerCatalog).mockResolvedValue([
      {
        id: 'player',
        full_name: 'Pérez Ana',
        active: true,
        team_players: [],
      },
    ])
  })

  it('keeps an unknown balance visible and assigns without sharing it with the player', async () => {
    render(
      <MemoryRouter>
        <MembershipStatementsScreen />
      </MemoryRouter>,
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Asignar ficha' }),
    )
    expect(screen.getByText(/Saldo pendiente · Sin confirmar/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Pérez Ana' }))

    expect(screen.queryByRole('checkbox', { name: /consulta privada/ })).toBe(
      null,
    )
    expect(screen.queryByText(/Visible para|Visibilidad para/)).toBe(null)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar asignación' }))

    expect(statements.assignMembershipStatement).toHaveBeenCalledWith(
      'statement',
      'player',
    )
    expect(
      await screen.findByText('La asignación quedó guardada.'),
    ).toBeVisible()
  })

  it('keeps the form open and says so when the assignment is refused', async () => {
    vi.mocked(statements.assignMembershipStatement)
      .mockRejectedValueOnce({ code: '23505' })
      .mockRejectedValueOnce({ code: '42501' })
    render(
      <MemoryRouter>
        <MembershipStatementsScreen />
      </MemoryRouter>,
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Asignar ficha' }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Pérez Ana' }))
    const save = screen.getByRole('button', { name: 'Guardar asignación' })

    fireEvent.click(save)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La ficha ya tiene una cuenta corriente para esa temporada y competencia.',
    )
    fireEvent.click(save)
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'No pudimos guardar la asignación.',
      ),
    )
    expect(screen.queryByText('La asignación quedó guardada.')).toBe(null)
  })
})
