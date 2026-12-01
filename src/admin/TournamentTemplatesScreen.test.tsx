import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { Result } from './adminQueries'
import type {
  QuotaOwner,
  QuotaRuleRecord,
  QuotaRuleRow,
} from './quotaRulesDraft'
import type {
  TournamentTemplateRecord,
  TournamentTemplateRow,
} from './tournamentTemplatesDraft'
import { TournamentTemplatesScreen } from './TournamentTemplatesScreen'
import type { AdminRole } from './useAdminSession'

/**
 * No database: every query is a fake, which is how the refusals are reached.
 * The copy itself (template edits never reaching a launched call) is the
 * database's job and is proven by `supabase/tests/tournament-structure.sql`.
 */
type Loader = () => Promise<Result<TournamentTemplateRecord[]>>
type Saver = (
  id: string | null,
  row: TournamentTemplateRow,
) => Promise<Result<null>>
type Remover = (id: string) => Promise<Result<null>>
type Launcher = (templateId: string) => Promise<Result<string>>
type RuleLoader = () => Promise<Result<QuotaRuleRecord[]>>
type RuleSaver = (
  owner: QuotaOwner,
  id: string | null,
  row: QuotaRuleRow,
  sortOrder: number,
) => Promise<Result<null>>

const template = (
  overrides: Partial<TournamentTemplateRecord> = {},
): TournamentTemplateRecord => ({
  id: 'template-1',
  name: 'Liga de invierno',
  competitionKey: 'beer',
  createdAt: '2026-11-30T12:00:00Z',
  totalPlayers: 48,
  teamCount: 4,
  substituteGoalkeepersPerTeam: 1,
  gender: 'mixed',
  depositCents: 1500000,
  totalFeeCents: null,
  ...overrides,
})

const quota = (overrides: Partial<QuotaRuleRecord> = {}): QuotaRuleRecord => ({
  id: 'rule-1',
  callId: null,
  templateId: 'template-1',
  dimension: 'position',
  matchValue: 'defensa',
  minCount: null,
  maxCount: 16,
  sortOrder: 0,
  ...overrides,
})

const ok = <T,>(data: T): Result<T> => ({ ok: true, data })

interface Options {
  templates?: TournamentTemplateRecord[]
  rules?: QuotaRuleRecord[]
  role?: AdminRole
  load?: ReturnType<typeof vi.fn<Loader>>
  save?: ReturnType<typeof vi.fn<Saver>>
  remove?: ReturnType<typeof vi.fn<Remover>>
  launch?: ReturnType<typeof vi.fn<Launcher>>
  loadRules?: ReturnType<typeof vi.fn<RuleLoader>>
  saveRule?: ReturnType<typeof vi.fn<RuleSaver>>
}

const show = ({
  templates = [],
  rules = [],
  role = 'general_administrator',
  load = vi.fn<Loader>().mockResolvedValue(ok(templates)),
  save = vi.fn<Saver>().mockResolvedValue(ok(null)),
  remove = vi.fn<Remover>().mockResolvedValue(ok(null)),
  launch = vi.fn<Launcher>().mockResolvedValue(ok('call-9')),
  loadRules = vi.fn<RuleLoader>().mockResolvedValue(ok(rules)),
  saveRule = vi.fn<RuleSaver>().mockResolvedValue(ok(null)),
}: Options = {}) => {
  render(
    <MemoryRouter>
      <TournamentTemplatesScreen
        launch={launch}
        load={load}
        loadRules={loadRules}
        remove={remove}
        removeRule={vi.fn().mockResolvedValue(ok(null))}
        role={role}
        save={save}
        saveRule={saveRule}
      />
    </MemoryRouter>,
  )
  return { load, save, remove, launch, loadRules, saveRule }
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('TournamentTemplatesScreen', () => {
  it('lists each template with its structure and its quotas', async () => {
    show({ templates: [template()], rules: [quota()] })

    const row = (await screen.findByText('Liga de invierno')).closest('li')!
    expect(
      within(row).getByText(
        /48 jugadores · 4 equipos · 1 arquero suplente por equipo · Mixto · Seña/,
      ),
    ).toBeVisible()
    expect(within(row).getByText('Cupos: Defensa: hasta 16')).toBeVisible()
    expect(
      screen.getByRole('link', { name: '¿Cómo funciona?' }),
    ).toHaveAttribute('href', '/admin/manual#convocatorias')
  })

  it('creates a template with its structure', async () => {
    const { save, load } = show()
    await screen.findByText(/Todavía no hay plantillas/)

    const button = screen.getByRole('button', { name: 'Guardar la plantilla' })
    expect(button).toBeDisabled()

    type('Nombre de la plantilla', ' Women’s Beer League ')
    fireEvent.change(screen.getByLabelText('Competencia (opcional)'), {
      target: { value: 'wubl' },
    })
    type('Jugadores en total (opcional)', '32')
    type('Equipos (opcional)', '4')
    fireEvent.click(screen.getByLabelText('Femenino'))
    type('Seña en pesos (opcional)', '10000')
    fireEvent.click(button)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Guardamos la plantilla.',
    )
    expect(save).toHaveBeenCalledWith(null, {
      name: 'Women’s Beer League',
      competition_key: 'wubl',
      total_players: 32,
      team_count: 4,
      substitute_goalkeepers_per_team: 1,
      gender: 'women',
      deposit_cents: 1000000,
      total_fee_cents: null,
    })
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('refuses an invalid template before it reaches the database', async () => {
    const { save } = show()
    await screen.findByText(/Todavía no hay plantillas/)

    type('Nombre de la plantilla', 'x'.repeat(121))
    type('Equipos (opcional)', '2.5')
    type('Costo total en pesos (opcional)', '0')

    expect(
      screen.getByText('El nombre puede tener hasta 120 caracteres.'),
    ).toBeVisible()
    expect(screen.getByText(/Los equipos tienen que ser/)).toBeVisible()
    expect(screen.getByText(/El costo total tiene que ser/)).toBeVisible()
    const button = screen.getByRole('button', { name: 'Guardar la plantilla' })
    expect(button).toBeDisabled()
    fireEvent.submit(button.closest('form')!)
    expect(save).not.toHaveBeenCalled()
  })

  it('says why a save failed and keeps what was typed', async () => {
    const save = vi
      .fn<Saver>()
      .mockResolvedValue({ ok: false, because: 'La base está dormida.' })
    const { load } = show({ save })
    await screen.findByText(/Todavía no hay plantillas/)

    type('Nombre de la plantilla', 'Beer League')
    fireEvent.click(
      screen.getByRole('button', { name: 'Guardar la plantilla' }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar la plantilla: La base está dormida.',
    )
    expect(screen.getByLabelText('Nombre de la plantilla')).toHaveValue(
      'Beer League',
    )
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('edits a template and loads its quotas into the editor', async () => {
    const { save, saveRule } = show({
      templates: [template()],
      rules: [quota()],
    })

    fireEvent.click(
      await screen.findByRole('button', { name: 'Editar «Liga de invierno»' }),
    )
    expect(screen.getByLabelText('Equipos (opcional)')).toHaveValue('4')
    expect(screen.getByLabelText('Seña en pesos (opcional)')).toHaveValue(
      '15000',
    )
    type('Jugadores en total (opcional)', '40')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar los cambios' }))
    await screen.findByText('Guardamos los cambios de la plantilla.')
    expect(save).toHaveBeenCalledWith(
      'template-1',
      expect.objectContaining({ total_players: 40, deposit_cents: 1500000 }),
    )

    fireEvent.click(
      screen.getByRole('button', { name: 'Editar «Liga de invierno»' }),
    )
    const editor = screen.getByRole('form', { name: 'Cupos de «Liga de invierno»' })
    expect(within(editor).getByText('Defensa')).toBeVisible()
    fireEvent.change(within(editor).getByLabelText('Número de categoría'), {
      target: { value: '2' },
    })
    fireEvent.change(within(editor).getByLabelText('Mínimo (opcional)'), {
      target: { value: '6' },
    })
    fireEvent.click(
      within(editor).getByRole('button', { name: 'Agregar el cupo' }),
    )
    await within(editor).findByText('Agregamos el cupo.')
    expect(saveRule).toHaveBeenCalledWith(
      { kind: 'template', id: 'template-1' },
      null,
      {
        dimension: 'category',
        match_value: '2',
        min_count: 6,
        max_count: null,
      },
      1,
    )
  })

  it('launches a call from a template and points to where it went', async () => {
    const { launch } = show({ templates: [template()] })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Lanzar convocatoria desde «Liga de invierno»',
      }),
    )

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Creamos la convocatoria «Liga de invierno» en borrador',
    )
    expect(launch).toHaveBeenCalledWith('template-1')
    expect(
      screen.getByRole('link', { name: 'Ir a Convocatorias' }),
    ).toHaveAttribute('href', '/admin/convocatorias')
  })

  it('says why a launch was refused', async () => {
    const launch = vi
      .fn<Launcher>()
      .mockResolvedValue({
        ok: false,
        because: 'La plantilla ya no existe en la base.',
      })
    show({ templates: [template()], launch })

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Lanzar convocatoria desde «Liga de invierno»',
      }),
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos lanzar la convocatoria desde «Liga de invierno»: La plantilla ya no existe en la base.',
    )
    expect(
      screen.queryByRole('link', { name: 'Ir a Convocatorias' }),
    ).toBeNull()
  })

  it('removes a template only after saying the calls stay as they are', async () => {
    const { remove } = show({ templates: [template()] })

    fireEvent.click(
      await screen.findByRole('button', { name: 'Quitar «Liga de invierno»' }),
    )
    expect(remove).not.toHaveBeenCalled()
    expect(
      screen.getByText(
        /Las convocatorias que ya se lanzaron desde ella no cambian/,
      ),
    ).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'No' }))
    expect(remove).not.toHaveBeenCalled()

    fireEvent.click(
      screen.getByRole('button', { name: 'Quitar «Liga de invierno»' }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Sí, quitar la plantilla' }),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Quitamos la plantilla «Liga de invierno».',
    )
    expect(remove).toHaveBeenCalledWith('template-1')
  })

  it('says why the list could not be read and offers to try again', async () => {
    const load = vi
      .fn<Loader>()
      .mockResolvedValueOnce({ ok: false, because: 'sin conexión' })
      .mockResolvedValueOnce(ok([template()]))
    show({ load })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos leer las plantillas: sin conexión',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Liga de invierno')).toBeVisible()
  })

  it('shows another role an explanation and never asks the database', async () => {
    const { load, loadRules } = show({
      templates: [template()],
      role: 'sporting_management',
    })

    expect(await screen.findByText(/Tu rol es Gestión deportiva/)).toBeVisible()
    expect(load).not.toHaveBeenCalled()
    expect(loadRules).not.toHaveBeenCalled()
    expect(screen.queryByLabelText('Nombre de la plantilla')).toBeNull()
  })
})
