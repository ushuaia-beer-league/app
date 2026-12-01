import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { TournamentCallStatus } from '../utils/tournament-phase'
import type { Result } from './adminQueries'
import type {
  QuotaOwner,
  QuotaRuleRecord,
  QuotaRuleRow,
} from './quotaRulesDraft'
import { TournamentCallsScreen } from './TournamentCallsScreen'
import type {
  TournamentCallRecord,
  TournamentCallRow,
} from './tournamentCallsDraft'
import type { AdminRole } from './useAdminSession'

/**
 * No database. The calls, the save and the status change are fakes, which is
 * the only way to exercise the refusals: row level security answers a refused
 * update with zero rows, and the screen has to say so.
 */
type Loader = () => Promise<Result<TournamentCallRecord[]>>
type Saver = (
  id: string | null,
  row: TournamentCallRow,
) => Promise<Result<null>>
type Mover = (id: string, status: TournamentCallStatus) => Promise<Result<null>>
type RuleLoader = () => Promise<Result<QuotaRuleRecord[]>>
type RuleSaver = (
  owner: QuotaOwner,
  id: string | null,
  row: QuotaRuleRow,
  sortOrder: number,
) => Promise<Result<null>>
type RuleRemover = (id: string) => Promise<Result<null>>

const quota = (overrides: Partial<QuotaRuleRecord> = {}): QuotaRuleRecord => ({
  id: 'rule-1',
  callId: 'call-1',
  templateId: null,
  dimension: 'category',
  matchValue: '1',
  minCount: 4,
  maxCount: 8,
  sortOrder: 0,
  ...overrides,
})

/** What a call with no structure typed writes. */
const NO_STRUCTURE = {
  total_players: null,
  team_count: null,
  substitute_goalkeepers_per_team: 1,
  gender: null,
  deposit_cents: null,
  total_fee_cents: null,
}

const call = (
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

const ok = <T,>(data: T): Result<T> => ({ ok: true, data })

interface Options {
  calls?: TournamentCallRecord[]
  load?: Loader
  save?: ReturnType<typeof vi.fn<Saver>>
  setStatus?: ReturnType<typeof vi.fn<Mover>>
  role?: AdminRole
  rules?: QuotaRuleRecord[]
  loadRules?: ReturnType<typeof vi.fn<RuleLoader>>
  saveRule?: ReturnType<typeof vi.fn<RuleSaver>>
  removeRule?: ReturnType<typeof vi.fn<RuleRemover>>
}

const show = ({
  calls = [],
  load = vi.fn<Loader>().mockResolvedValue(ok(calls)),
  save = vi.fn<Saver>().mockResolvedValue(ok(null)),
  setStatus = vi.fn<Mover>().mockResolvedValue(ok(null)),
  role = 'general_administrator',
  rules = [],
  loadRules = vi.fn<RuleLoader>().mockResolvedValue(ok(rules)),
  saveRule = vi.fn<RuleSaver>().mockResolvedValue(ok(null)),
  removeRule = vi.fn<RuleRemover>().mockResolvedValue(ok(null)),
}: Options = {}) => {
  render(
    <MemoryRouter>
      <TournamentCallsScreen
        load={load}
        loadRules={loadRules}
        removeRule={removeRule}
        role={role}
        save={save}
        saveRule={saveRule}
        setStatus={setStatus}
      />
    </MemoryRouter>,
  )
  return { load, save, setStatus, loadRules, saveRule, removeRule }
}

const field = (label: string) => screen.getByLabelText(label)
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } })

describe('TournamentCallsScreen', () => {
  it('lists the calls with what the public card will say', async () => {
    show({
      calls: [
        call(),
        call({
          id: 'call-2',
          name: 'Torneo de Verano',
          status: 'open',
          startsOn: null,
          venue: null,
          venueNote: 'Pista de la escuela',
          competitionKey: null,
        }),
      ],
    })

    const draftRow = (await screen.findByText('Beer League Invierno')).closest(
      'li',
    )!
    expect(within(draftRow).getByText('Borrador')).toBeVisible()
    expect(
      within(draftRow).getByText(/Empieza el 6 de marzo de 2027 · Bahía/),
    ).toBeVisible()

    const openRow = screen.getByText('Torneo de Verano').closest('li')!
    expect(within(openRow).getByText('Inscripción abierta')).toBeVisible()
    expect(
      within(openRow).getByText(/Fecha a confirmar · Pista de la escuela/),
    ).toBeVisible()
    expect(
      screen.getByRole('link', { name: '¿Cómo funciona?' }),
    ).toHaveAttribute('href', '/admin/manual#convocatorias')
  })

  it('creates a draft from the form and reads the list again', async () => {
    const { save, load } = show()
    await screen.findByText(/Todavía no hay convocatorias/)

    const button = screen.getByRole('button', { name: 'Guardar como borrador' })
    // An empty name is refused without a complaint on a fresh form.
    expect(button).toBeDisabled()

    type('Nombre del torneo', '  Beer League Invierno  ')
    type('Empieza (opcional)', '2027-03-06')
    fireEvent.click(screen.getByLabelText('Poli'))
    fireEvent.click(button)

    expect(
      await screen.findByText(/Guardamos la convocatoria como borrador/),
    ).toBeVisible()
    expect(save).toHaveBeenCalledWith(null, {
      name: 'Beer League Invierno',
      competition_key: null,
      starts_on: '2027-03-06',
      venue: 'poli',
      venue_note: null,
      registration_closes_on: null,
      ...NO_STRUCTURE,
    })
    expect(load).toHaveBeenCalledTimes(2)
    expect(field('Nombre del torneo')).toHaveValue('')
  })

  it('refuses an invalid draft before it reaches the database', async () => {
    const { save } = show()
    await screen.findByText(/Todavía no hay convocatorias/)

    type('Nombre del torneo', 'x'.repeat(121))
    type('Empieza (opcional)', '2022-12-31')

    expect(
      screen.getByText('El nombre puede tener hasta 120 caracteres.'),
    ).toBeVisible()
    expect(
      screen.getByText(/La fecha de comienzo tiene que ser un día real/),
    ).toBeVisible()
    const button = screen.getByRole('button', { name: 'Guardar como borrador' })
    expect(button).toBeDisabled()
    fireEvent.submit(button.closest('form')!)
    expect(save).not.toHaveBeenCalled()
  })

  it('warns, and still saves, when registration closes after the start', async () => {
    const { save } = show()
    await screen.findByText(/Todavía no hay convocatorias/)

    type('Nombre del torneo', 'Beer League Invierno')
    type('Empieza (opcional)', '2027-03-06')
    type('Cierre de inscripción (opcional)', '2027-03-10')

    expect(
      screen.getByText(/La inscripción cierra después de que empieza/),
    ).toBeVisible()
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar como borrador' }),
    )
    await screen.findByRole('status')
    expect(save).toHaveBeenCalled()
  })

  it('says why a save failed and keeps what was typed', async () => {
    const save = vi
      .fn<Saver>()
      .mockResolvedValue({ ok: false, because: 'La base está dormida.' })
    const { load } = show({ save })
    await screen.findByText(/Todavía no hay convocatorias/)

    type('Nombre del torneo', 'Beer League Invierno')
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar como borrador' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar la convocatoria: La base está dormida.',
    )
    expect(field('Nombre del torneo')).toHaveValue('Beer League Invierno')
    // A refusal changed nothing, so the list is not read again.
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('edits a call without touching its status', async () => {
    const { save } = show({ calls: [call({ status: 'open' })] })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Editar «Beer League Invierno»',
      }),
    )
    expect(field('Nombre del torneo')).toHaveValue('Beer League Invierno')
    type('Otro lugar o aclaración (opcional)', 'Vestuario 2')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar los cambios' }))

    await screen.findByText('Guardamos los cambios.')
    expect(save).toHaveBeenCalledWith('call-1', {
      name: 'Beer League Invierno',
      competition_key: 'beer',
      starts_on: '2027-03-06',
      venue: 'bahia',
      venue_note: 'Vestuario 2',
      registration_closes_on: null,
      ...NO_STRUCTURE,
    })
  })

  it('publishes a draft only after saying what it does to the home', async () => {
    const { setStatus } = show({ calls: [call()] })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Publicar: «Beer League Invierno»',
      }),
    )
    expect(setStatus).not.toHaveBeenCalled()
    expect(
      screen.getByText(/Desde que la publicás, el inicio del sitio anuncia/),
    ).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Sí, publicar' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      '«Beer League Invierno» quedó en «Inscripción abierta».',
    )
    expect(setStatus).toHaveBeenCalledWith('call-1', 'open')
  })

  it('lets the operator back out of a cancellation', async () => {
    const { setStatus } = show({ calls: [call({ status: 'open' })] })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Cancelar el torneo: «Beer League Invierno»',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'No' }))

    expect(setStatus).not.toHaveBeenCalled()
    expect(screen.queryByText(/no se puede volver atrás/)).toBeNull()
  })

  it('closes registration in one step and cancels after confirming', async () => {
    const { setStatus } = show({ calls: [call({ status: 'open' })] })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Cerrar la inscripción: «Beer League Invierno»',
      }),
    )
    await screen.findByRole('status')
    expect(setStatus).toHaveBeenLastCalledWith('call-1', 'closed')

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancelar el torneo: «Beer League Invierno»',
      }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Sí, cancelar el torneo' }),
    )
    await screen.findByText(/quedó en «Cancelado»/)
    expect(setStatus).toHaveBeenLastCalledWith('call-1', 'cancelled')
  })

  it('says so when the database refuses a status change', async () => {
    const setStatus = vi.fn<Mover>().mockResolvedValue({
      ok: false,
      because: 'La base solo acepta este cambio de la administración general.',
    })
    show({ calls: [call({ status: 'open' })], setStatus })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Cerrar la inscripción: «Beer League Invierno»',
      }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos cambiar «Beer League Invierno»: La base solo acepta este cambio de la administración general.',
    )
  })

  it('shows another role the list and an explanation, never the form', async () => {
    show({ calls: [call({ status: 'open' })], role: 'communications' })

    await screen.findByText('Beer League Invierno')
    expect(screen.getByText(/Tu rol es Comunicación/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Cerrar/ })).toBeNull()
    expect(screen.queryByLabelText('Nombre del torneo')).toBeNull()
  })

  it('saves the structure and the conditions typed with the call', async () => {
    const { save } = show()
    await screen.findByText(/Todavía no hay convocatorias/)

    type('Nombre del torneo', 'Beer League Invierno')
    type('Jugadores en total (opcional)', ' 48 ')
    type('Equipos (opcional)', '4')
    type('Arqueros suplentes por equipo', '0')
    fireEvent.click(screen.getByLabelText('Femenino'))
    type('Seña en pesos (opcional)', '15000,50')
    type('Costo total en pesos (opcional)', '60000')
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar como borrador' }),
    )

    await screen.findByRole('status')
    expect(save).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        total_players: 48,
        team_count: 4,
        substitute_goalkeepers_per_team: 0,
        gender: 'women',
        deposit_cents: 1500050,
        total_fee_cents: 6000000,
      }),
    )
  })

  it('refuses a non-positive count and an amount it cannot read', async () => {
    const { save } = show()
    await screen.findByText(/Todavía no hay convocatorias/)

    type('Nombre del torneo', 'Beer League Invierno')
    type('Equipos (opcional)', '0')
    type('Jugadores en total (opcional)', '-3')
    type('Seña en pesos (opcional)', '15.000')
    type('Arqueros suplentes por equipo', '')

    expect(
      screen.getByText(/Los equipos tienen que ser un número entero mayor/),
    ).toBeVisible()
    expect(
      screen.getByText(/El total de jugadores tiene que ser un número entero/),
    ).toBeVisible()
    expect(screen.getByText(/La seña tiene que ser un monto/)).toBeVisible()
    expect(
      screen.getByText(/Los arqueros suplentes por equipo tienen que ser/),
    ).toBeVisible()
    const button = screen.getByRole('button', { name: 'Guardar como borrador' })
    expect(button).toBeDisabled()
    fireEvent.submit(button.closest('form')!)
    expect(save).not.toHaveBeenCalled()
  })

  it('warns, and still saves, when the deposit is larger than the total', async () => {
    const { save } = show()
    await screen.findByText(/Todavía no hay convocatorias/)

    type('Nombre del torneo', 'Beer League Invierno')
    type('Seña en pesos (opcional)', '70000')
    type('Costo total en pesos (opcional)', '60000')

    expect(
      screen.getByText(/La seña es mayor que el costo total/),
    ).toBeVisible()
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar como borrador' }),
    )
    await screen.findByRole('status')
    expect(save).toHaveBeenCalled()
  })

  it('lists the structure and the quotas of each call', async () => {
    show({
      calls: [
        call({
          totalPlayers: 48,
          teamCount: 4,
          gender: 'mixed',
          depositCents: 1500000,
        }),
        call({ id: 'call-2', name: 'Torneo de Verano' }),
      ],
      rules: [quota()],
    })

    const row = (await screen.findByText('Beer League Invierno')).closest('li')!
    expect(
      within(row).getByText(
        /48 jugadores · 4 equipos · 1 arquero suplente por equipo · Mixto · Seña \$\s15\.000,00/,
      ),
    ).toBeVisible()
    expect(
      await within(row).findByText('Cupos: Categoría 1: entre 4 y 8'),
    ).toBeVisible()
    const other = screen.getByText('Torneo de Verano').closest('li')!
    expect(within(other).getByText('Sin cupos')).toBeVisible()
  })

  it('offers the quotas only once the call exists', async () => {
    show()
    await screen.findByText(/Todavía no hay convocatorias/)

    expect(
      screen.getByText(/Los cupos por categoría y por posición se cargan/),
    ).toBeVisible()
    expect(screen.queryByRole('form', { name: /Cupos de/ })).toBeNull()
  })

  it('adds a quota to the call being edited and reads the quotas again', async () => {
    const { saveRule, loadRules } = show({
      calls: [call()],
      rules: [quota()],
    })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Editar «Beer League Invierno»',
      }),
    )
    const editor = screen.getByRole('form', {
      name: 'Cupos de «Beer League Invierno»',
    })
    fireEvent.change(within(editor).getByLabelText('Número de categoría'), {
      target: { value: '03' },
    })
    fireEvent.change(within(editor).getByLabelText('Mínimo (opcional)'), {
      target: { value: '2' },
    })
    fireEvent.click(
      within(editor).getByRole('button', { name: 'Agregar el cupo' }),
    )

    expect(await within(editor).findByRole('status')).toHaveTextContent(
      'Agregamos el cupo.',
    )
    expect(saveRule).toHaveBeenCalledWith(
      { kind: 'call', id: 'call-1' },
      null,
      {
        dimension: 'category',
        match_value: '3',
        min_count: 2,
        max_count: null,
      },
      1,
    )
    expect(loadRules).toHaveBeenCalledTimes(2)
  })

  it('adds a quota by position', async () => {
    const { saveRule } = show({ calls: [call()] })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Editar «Beer League Invierno»',
      }),
    )
    const editor = screen.getByRole('form', { name: /Cupos de/ })
    fireEvent.change(within(editor).getByLabelText('Cupo por'), {
      target: { value: 'position' },
    })
    fireEvent.change(within(editor).getByLabelText('Posición'), {
      target: { value: 'defensa' },
    })
    fireEvent.change(within(editor).getByLabelText('Máximo (opcional)'), {
      target: { value: '6' },
    })
    fireEvent.click(
      within(editor).getByRole('button', { name: 'Agregar el cupo' }),
    )

    await within(editor).findByRole('status')
    expect(saveRule).toHaveBeenCalledWith(
      { kind: 'call', id: 'call-1' },
      null,
      {
        dimension: 'position',
        match_value: 'defensa',
        min_count: null,
        max_count: 6,
      },
      0,
    )
  })

  it('refuses a quota with a minimum above the maximum, no value or a repeat', async () => {
    const { saveRule } = show({ calls: [call()], rules: [quota()] })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Editar «Beer League Invierno»',
      }),
    )
    const editor = screen.getByRole('form', { name: /Cupos de/ })
    const typeIn = (label: string, value: string) =>
      fireEvent.change(within(editor).getByLabelText(label), {
        target: { value },
      })
    const add = within(editor).getByRole('button', { name: 'Agregar el cupo' })

    typeIn('Mínimo (opcional)', '5')
    typeIn('Máximo (opcional)', '4')
    expect(
      within(editor).getByText('El mínimo no puede ser mayor que el máximo.'),
    ).toBeVisible()
    expect(
      within(editor).getByText('Escribí el número de categoría.'),
    ).toBeVisible()
    expect(add).toBeDisabled()

    typeIn('Máximo (opcional)', '0')
    expect(
      within(editor).getByText(/El máximo tiene que ser un número entero/),
    ).toBeVisible()

    typeIn('Número de categoría', '1')
    typeIn('Máximo (opcional)', '')
    expect(
      within(editor).getByText(/Ya hay un cupo para categoría 1/),
    ).toBeVisible()
    fireEvent.submit(editor)
    expect(saveRule).not.toHaveBeenCalled()
  })

  it('says why a quota was not saved and keeps what was typed', async () => {
    const saveRule = vi
      .fn<RuleSaver>()
      .mockResolvedValue({ ok: false, because: 'La base está dormida.' })
    const { loadRules } = show({ calls: [call()], saveRule })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Editar «Beer League Invierno»',
      }),
    )
    const editor = screen.getByRole('form', { name: /Cupos de/ })
    fireEvent.change(within(editor).getByLabelText('Número de categoría'), {
      target: { value: '2' },
    })
    fireEvent.change(within(editor).getByLabelText('Máximo (opcional)'), {
      target: { value: '10' },
    })
    fireEvent.click(
      within(editor).getByRole('button', { name: 'Agregar el cupo' }),
    )

    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      'No pudimos guardar el cupo: La base está dormida.',
    )
    expect(within(editor).getByLabelText('Número de categoría')).toHaveValue(
      '2',
    )
    expect(loadRules).toHaveBeenCalledTimes(1)
  })

  it('edits and removes a quota of the call being edited', async () => {
    const { saveRule, removeRule } = show({
      calls: [call()],
      rules: [quota()],
    })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Editar «Beer League Invierno»',
      }),
    )
    const editor = screen.getByRole('form', { name: /Cupos de/ })
    fireEvent.click(
      within(editor).getByRole('button', {
        name: 'Editar el cupo de categoría 1',
      }),
    )
    expect(within(editor).getByLabelText('Mínimo (opcional)')).toHaveValue('4')
    fireEvent.change(within(editor).getByLabelText('Máximo (opcional)'), {
      target: { value: '10' },
    })
    fireEvent.click(
      within(editor).getByRole('button', { name: 'Guardar el cupo' }),
    )
    await within(editor).findByText('Guardamos el cupo.')
    expect(saveRule).toHaveBeenCalledWith(
      { kind: 'call', id: 'call-1' },
      'rule-1',
      { dimension: 'category', match_value: '1', min_count: 4, max_count: 10 },
      1,
    )

    fireEvent.click(
      within(editor).getByRole('button', {
        name: 'Quitar el cupo de categoría 1',
      }),
    )
    await within(editor).findByText('Quitamos el cupo de categoría 1.')
    expect(removeRule).toHaveBeenCalledWith('rule-1')
  })

  it('says why a quota could not be removed', async () => {
    const removeRule = vi.fn<RuleRemover>().mockResolvedValue({
      ok: false,
      because: 'La base solo acepta este cambio de la administración general.',
    })
    show({ calls: [call()], rules: [quota()], removeRule })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Editar «Beer League Invierno»',
      }),
    )
    const editor = screen.getByRole('form', { name: /Cupos de/ })
    fireEvent.click(
      within(editor).getByRole('button', {
        name: 'Quitar el cupo de categoría 1',
      }),
    )

    expect(await within(editor).findByRole('alert')).toHaveTextContent(
      'No pudimos quitar el cupo: La base solo acepta este cambio',
    )
  })

  it('shows sporting management the quotas, and no way to change them', async () => {
    const { loadRules } = show({
      calls: [call({ status: 'open' })],
      rules: [quota()],
      role: 'sporting_management',
    })

    expect(
      await screen.findByText('Cupos: Categoría 1: entre 4 y 8'),
    ).toBeVisible()
    expect(loadRules).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /Editar/ })).toBeNull()
    expect(screen.queryByRole('form', { name: /Cupos de/ })).toBeNull()
  })

  it('does not ask for the quotas for communications', async () => {
    const { loadRules } = show({
      calls: [call({ status: 'open' })],
      role: 'communications',
    })

    await screen.findByText('Beer League Invierno')
    expect(loadRules).not.toHaveBeenCalled()
    expect(screen.queryByText(/Cupos|Sin cupos/)).toBeNull()
  })

  it('says so when the quotas cannot be read, and still lists the calls', async () => {
    show({
      calls: [call()],
      loadRules: vi
        .fn<RuleLoader>()
        .mockResolvedValue({ ok: false, because: 'sin conexión' }),
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos leer los cupos: sin conexión',
    )
    expect(screen.getByText('Beer League Invierno')).toBeVisible()
  })

  it('says why the list could not be read and offers to try again', async () => {
    const load = vi
      .fn<Loader>()
      .mockResolvedValueOnce({ ok: false, because: 'sin conexión' })
      .mockResolvedValueOnce(ok([call()]))
    show({ load })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos leer las convocatorias: sin conexión',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('Beer League Invierno')).toBeVisible()
  })
})
