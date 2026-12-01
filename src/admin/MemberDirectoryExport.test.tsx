import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemberDirectoryExport } from './MemberDirectoryExport'
import { loadMemberDirectory } from '../player/memberDirectoryQueries'

vi.mock('../player/memberDirectoryQueries')

type Member = Awaited<ReturnType<typeof loadMemberDirectory>>[number]

const member: Member = {
  entry_key: 'statement',
  statement_id: 'statement',
  player_id: 'player',
  full_name: 'Ana Pérez',
  username: 'ana',
  document: '99887766',
  birth_date: '2000-05-08',
  email: 'ana@example.test',
  phone: '+54 2901 555111',
  sport_position: 'Delantera',
  sport_level: 'Inicial',
  registration_role: 'player',
  substitute_if_full: true,
  wants_referee: false,
  wants_table: true,
  declared_tournament: 'wubl',
  active_tournaments: 'Women’s Beer League',
  declared_member: true,
  membership_active: true,
  fee_cents: 150000,
  season_year: 2026,
  competition: 'Women’s Beer League',
  payments_cents: [100000, 250000],
  payment_methods: ['Efectivo', 'Transferencia'],
  payment_dates: ['2026-10-01', '2026-11-03'],
  balance_cents: 500000,
  due_on: '2026-12-12',
}

async function downloadCsv(rows: Member[]) {
  vi.mocked(loadMemberDirectory).mockResolvedValueOnce(rows)
  const create = vi.fn().mockReturnValue('blob:test')
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }),
  )
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {})
  render(<MemberDirectoryExport />)
  fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }))

  await waitFor(() => expect(click).toHaveBeenCalledOnce())
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsText(create.mock.calls[0]?.[0] as Blob)
  })
}

describe('exporting the member directory', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('downloads one row per statement with contact, membership and payment details', async () => {
    const contents = await downloadCsv([member])

    const [header, row] = contents.trim().split('\r\n')
    expect(header).toContain(
      '"Nivel deportivo","Se anota como","Suplente si no hay cupo","Quiere ser árbitro","Quiere ser mesa"',
    )
    expect(row).toContain(
      '"Inicial","Jugador","Sí","No","Sí","Women’s Beer League"',
    )
    expect(contents.trim().split('\r\n')).toHaveLength(2)
    expect(contents).toContain('"99887766"')
    expect(contents).toContain(
      '"1000.00","Efectivo","2026-10-01","2500.00","Transferencia","2026-11-03"',
    )
    expect(contents).toContain('"5000.00","2026-12-12"')
  })

  it('leaves the registration answers blank when nobody gave them, and the fallback blank for a substitute', async () => {
    const contents = await downloadCsv([
      {
        ...member,
        username: 'sub',
        registration_role: 'substitute',
        substitute_if_full: false,
        wants_referee: true,
        wants_table: false,
      },
      {
        ...member,
        username: 'legacy',
        // Registered before the question existed: the database returns nulls.
        registration_role: null,
        substitute_if_full: null,
        wants_referee: null,
        wants_table: null,
      } as unknown as Member,
    ])

    const [, substitute, legacy] = contents.trim().split('\r\n')
    expect(substitute).toContain(
      '"Inicial","Suplente","","Sí","No","Women’s Beer League"',
    )
    expect(legacy).toContain('"Inicial","","","","","Women’s Beer League"')
  })

  it('reports an unavailable or forbidden export', async () => {
    vi.mocked(loadMemberDirectory).mockRejectedValueOnce(new Error('forbidden'))
    render(<MemberDirectoryExport />)
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos exportar',
    )
  })
})
