import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AdminApp } from './AdminApp'
import * as queries from './adminQueries'
import type { SeasonRecord } from './seasonsDraft'

/**
 * These cases exist because the panel shipped unreachable.
 *
 * Every screen was built and tested on its own, and every one of them answered
 * "todavía no construimos esta pantalla" in production. `main.tsx` mounts
 * `AdminApp` under `path="/admin/*"`, which makes the `Routes` inside it a
 * descendant: it matches against what is left of the path after the parent
 * consumed `/admin`, so a route declared as `/admin/equipos` in there matches
 * nothing and the catch-all answers instead.
 *
 * Nothing caught it. The screens' own tests render the screens, not the routing,
 * and a test that rendered `AdminApp` on its own would have passed with the
 * absolute paths, because then there is no parent to consume anything. So the
 * whole point of this file is that it mounts the panel **the way production
 * mounts it**, parent route and all.
 */

const session = vi.hoisted(() => ({
  role: 'general_administrator' as
    'general_administrator' | 'sporting_management' | 'communications',
}))

vi.mock('./useAdminSession', async () => {
  const actual =
    await vi.importActual<typeof import('./useAdminSession')>(
      './useAdminSession',
    )
  return {
    ...actual,
    useAdminSession: () => ({
      status: {
        state: 'ready' as const,
        email: 'general@example.com',
        role: session.role,
      },
      signIn: vi.fn(),
      signOut: vi.fn(),
      error: null,
    }),
  }
})

// The loaders the season reaches, wrapped so a case can see which year each
// was asked for. Unless a case says otherwise they run for real, and with no
// database in a test they answer "no connection".
vi.mock('./adminQueries', async () => {
  const actual =
    await vi.importActual<typeof import('./adminQueries')>('./adminQueries')
  return {
    ...actual,
    loadSeasonsAndCompetitions: vi.fn(actual.loadSeasonsAndCompetitions),
    loadAdminMatches: vi.fn(actual.loadAdminMatches),
    loadTeamsPage: vi.fn(actual.loadTeamsPage),
    loadFixture: vi.fn(actual.loadFixture),
    loadSponsors: vi.fn(actual.loadSponsors),
    loadPhotos: vi.fn(actual.loadPhotos),
  }
})

/** The panel as `main.tsx` builds it: the admin under a parent route. */
function mountLikeProduction(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
        <Route path="*" element={<p>the public site</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

const NOT_BUILT = /todavía no construimos/i

beforeEach(() => {
  vi.clearAllMocks()
  session.role = 'general_administrator'
  window.localStorage.clear()
  vi.mocked(queries.loadSeasonsAndCompetitions).mockResolvedValue({
    ok: false,
    because: 'sin conexión',
  })
})

describe('the panel mounted the way production mounts it', () => {
  it.each([
    ['/admin', /partidos/i],
    ['/admin/equipos', /equipos/i],
    ['/admin/fixture', /fixture/i],
    ['/admin/vinculaciones', /vinculaciones/i],
    ['/admin/categorias', /categorías/i],
    ['/admin/cuentas-corrientes', /cuentas corrientes/i],
    ['/admin/sponsors', /sponsors/i],
    ['/admin/fotos', /fotos/i],
    ['/admin/avatares', /avatares/i],
    ['/admin/temporadas', /temporadas/i],
    ['/admin/convocatorias', /convocatorias/i],
    ['/admin/plantillas', /plantillas/i],
    ['/admin/administradores', /administradores/i],
    ['/admin/visitas', /visitas/i],
  ])('reaches a real screen at %s', (path) => {
    mountLikeProduction(path)

    // The screens read from a database this test has no connection to, so each
    // one shows its own loading or its own "no connection". Any of those is a
    // screen. What must never appear is the catch-all.
    expect(screen.queryByText(NOT_BUILT)).toBeNull()
  })

  it('still answers the catch-all for a path the panel does not have', () => {
    mountLikeProduction('/admin/no-existe')

    expect(screen.getByText(NOT_BUILT)).toBeVisible()
  })

  it('leaves anything outside /admin to the public site', () => {
    mountLikeProduction('/')

    expect(screen.getByText('the public site')).toBeVisible()
  })
})

function nav() {
  return screen.getByRole('navigation', { name: 'Secciones del panel' })
}

function trigger(name: string) {
  return within(nav()).getByRole('button', { name })
}

function panelOf(button: HTMLElement) {
  const id = button.getAttribute('aria-controls')
  const panel = id === null ? null : document.getElementById(id)
  if (panel === null) throw new Error(`no panel for ${button.textContent}`)
  return panel
}

/** The menu as each role sees it: each group opened in turn, its links read. */
function menu() {
  return Object.fromEntries(
    within(nav())
      .getAllByRole('button')
      .map((button) => {
        fireEvent.click(button)
        const links = within(panelOf(button))
          .getAllByRole('link')
          .map((link) => link.textContent)
        fireEvent.click(button)
        return [button.textContent?.toLowerCase(), links]
      }),
  )
}

describe('the grouped menu', () => {
  it('gives the general administrator every link in its three groups', () => {
    mountLikeProduction('/admin/manual')

    expect(menu()).toEqual({
      partidos: ['Lista de partidos', 'Equipos', 'Fixture', 'Categorías'],
      marketing: [
        'Sponsors',
        'Fotos',
        'Textos',
        'Contacto',
        'Avatares',
        'Visitas',
      ],
      administración: [
        'Vinculaciones',
        'Temporadas',
        'Convocatorias',
        'Plantillas',
        'Cuentas corrientes',
        'Administradores',
        'Manual',
      ],
    })
  })

  it('shows sporting management the sporting links and no league ones', () => {
    session.role = 'sporting_management'
    mountLikeProduction('/admin/manual')

    expect(menu()).toEqual({
      partidos: ['Lista de partidos', 'Equipos', 'Fixture', 'Categorías'],
      marketing: ['Visitas'],
      administración: ['Vinculaciones', 'Manual'],
    })
  })

  it('shows communications no sporting or league link', () => {
    session.role = 'communications'
    mountLikeProduction('/admin/manual')

    expect(menu()).toEqual({
      partidos: ['Lista de partidos'],
      marketing: [
        'Sponsors',
        'Fotos',
        'Textos',
        'Contacto',
        'Avatares',
        'Visitas',
      ],
      administración: ['Manual'],
    })
  })

  it.each([
    ['communications', '/admin/categorias'],
    ['communications', '/admin/vinculaciones'],
    ['sporting_management', '/admin/cuentas-corrientes'],
    ['sporting_management', '/admin/avatares'],
    ['sporting_management', '/admin/convocatorias'],
    ['communications', '/admin/convocatorias'],
    ['sporting_management', '/admin/plantillas'],
  ] as const)('refuses %s at %s instead of opening it', (role, path) => {
    session.role = role
    mountLikeProduction(path)

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Tu rol no tiene acceso a esta pantalla.',
    )
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })
})

describe('the menu as dropdowns', () => {
  it('starts with every panel closed and no link reachable', () => {
    mountLikeProduction('/admin/manual')

    for (const name of ['Partidos', 'Marketing', 'Administración']) {
      expect(trigger(name)).toHaveAttribute('aria-expanded', 'false')
      expect(panelOf(trigger(name))).not.toBeVisible()
    }
    expect(within(nav()).queryAllByRole('link')).toEqual([])
  })

  it('opens a panel on a click and closes it on the next', () => {
    mountLikeProduction('/admin/manual')

    fireEvent.click(trigger('Marketing'))
    expect(trigger('Marketing')).toHaveAttribute('aria-expanded', 'true')
    expect(panelOf(trigger('Marketing'))).toBeVisible()

    fireEvent.click(trigger('Marketing'))
    expect(trigger('Marketing')).toHaveAttribute('aria-expanded', 'false')
    expect(panelOf(trigger('Marketing'))).not.toBeVisible()
  })

  it('keeps one panel open at a time', () => {
    mountLikeProduction('/admin/manual')

    fireEvent.click(trigger('Partidos'))
    fireEvent.click(trigger('Administración'))

    expect(trigger('Partidos')).toHaveAttribute('aria-expanded', 'false')
    expect(trigger('Administración')).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes on Escape and hands focus back to the trigger', () => {
    mountLikeProduction('/admin/manual')

    fireEvent.click(trigger('Partidos'))
    within(panelOf(trigger('Partidos')))
      .getByRole('link', { name: 'Fixture' })
      .focus()
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })

    expect(trigger('Partidos')).toHaveAttribute('aria-expanded', 'false')
    expect(trigger('Partidos')).toHaveFocus()
  })

  it('closes on a click outside it, and not on one inside', () => {
    mountLikeProduction('/admin/manual')

    fireEvent.click(trigger('Partidos'))
    fireEvent.pointerDown(panelOf(trigger('Partidos')))
    expect(trigger('Partidos')).toHaveAttribute('aria-expanded', 'true')

    fireEvent.pointerDown(document.body)
    expect(trigger('Partidos')).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes when focus tabs out of the menu', () => {
    mountLikeProduction('/admin/manual')

    fireEvent.click(trigger('Partidos'))
    fireEvent.blur(
      within(panelOf(trigger('Partidos'))).getByRole('link', {
        name: 'Categorías',
      }),
      { relatedTarget: screen.getByRole('button', { name: 'Salir' }) },
    )

    expect(trigger('Partidos')).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes when one of its links is followed, and the screen opens', () => {
    mountLikeProduction('/admin/manual')

    fireEvent.click(trigger('Administración'))
    fireEvent.click(
      within(panelOf(trigger('Administración'))).getByRole('link', {
        name: 'Temporadas',
      }),
    )

    expect(trigger('Administración')).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByRole('heading', { name: 'Temporadas y competencias' }),
    ).toBeVisible()
  })

  it.each([
    ['/admin', 'Partidos'],
    ['/admin/partidos/abc', 'Partidos'],
    ['/admin/fixture', 'Partidos'],
    ['/admin/fotos', 'Marketing'],
    ['/admin/manual', 'Administración'],
  ])('marks the group holding %s as current', (path, current) => {
    mountLikeProduction(path)

    for (const name of ['Partidos', 'Marketing', 'Administración']) {
      if (name === current)
        expect(trigger(name)).toHaveAttribute('aria-current', 'true')
      else expect(trigger(name)).not.toHaveAttribute('aria-current')
    }
  })

  it.each([
    ['/admin', 'Lista de partidos'],
    // Where signing in lands, which NavLink's `end` would not count.
    ['/admin/', 'Lista de partidos'],
    ['/admin/equipos/nuevo', 'Equipos'],
  ])('marks the link for %s as the page on show', (path, label) => {
    mountLikeProduction(path)
    fireEvent.click(trigger('Partidos'))

    const links = within(panelOf(trigger('Partidos'))).getAllByRole('link')
    expect(
      links
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map((link) => link.textContent),
    ).toEqual([label])
  })

  it('marks no link on the match sheet, only its group', () => {
    mountLikeProduction('/admin/partidos/abc')
    fireEvent.click(trigger('Partidos'))

    expect(
      within(panelOf(trigger('Partidos')))
        .getAllByRole('link')
        .filter((link) => link.hasAttribute('aria-current')),
    ).toEqual([])
  })

  it('opens on hover and closes shortly after the pointer leaves', async () => {
    mountLikeProduction('/admin/manual')
    const group = trigger('Marketing').parentElement as HTMLElement

    fireEvent.mouseEnter(group)
    expect(trigger('Marketing')).toHaveAttribute('aria-expanded', 'true')

    fireEvent.mouseLeave(group)
    // Not at once: the pointer needs a moment to cross into the panel.
    expect(trigger('Marketing')).toHaveAttribute('aria-expanded', 'true')
    await waitFor(() =>
      expect(trigger('Marketing')).toHaveAttribute('aria-expanded', 'false'),
    )
  })

  it('keeps a hovered panel open once it is clicked', async () => {
    mountLikeProduction('/admin/manual')
    const group = trigger('Marketing').parentElement as HTMLElement

    fireEvent.mouseEnter(group)
    fireEvent.click(trigger('Marketing'))
    fireEvent.mouseLeave(group)
    await new Promise((resolve) => setTimeout(resolve, 250))

    expect(trigger('Marketing')).toHaveAttribute('aria-expanded', 'true')
  })
})

const SEASONS: SeasonRecord[] = [
  {
    id: 's-2025',
    year: 2025,
    startsOn: null,
    endsOn: null,
    status: 'finished',
  },
  { id: 's-2026', year: 2026, startsOn: null, endsOn: null, status: 'active' },
  {
    id: 's-2027',
    year: 2027,
    startsOn: null,
    endsOn: null,
    status: 'upcoming',
  },
]

function seasonsAnswer(seasons: SeasonRecord[] = SEASONS) {
  vi.mocked(queries.loadSeasonsAndCompetitions).mockResolvedValue({
    ok: true,
    data: { seasons, competitions: [] },
  })
}

function seasonTrigger() {
  return screen.getByRole('button', { name: /^temporada/i })
}

describe('the season in the bar', () => {
  it('lists the seasons the database has, the current one chosen', async () => {
    seasonsAnswer()
    mountLikeProduction('/admin/manual')

    fireEvent.click(seasonTrigger())
    const list = await screen.findByRole('list', {
      name: 'Temporadas cargadas',
    })

    expect(
      within(list)
        .getAllByRole('button')
        .map((option) => option.textContent),
    ).toEqual(['2027Por comenzar', '2026En curso', '2025Finalizada'])
    expect(within(list).getByRole('button', { name: /2026/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(seasonTrigger()).toHaveTextContent('Temporada 2026')
  })

  it.each([
    ['/admin', () => queries.loadAdminMatches],
    ['/admin/equipos', () => queries.loadTeamsPage],
    ['/admin/fixture', () => queries.loadFixture],
    ['/admin/sponsors', () => queries.loadSponsors],
    ['/admin/fotos', () => queries.loadPhotos],
  ])('makes %s load the season chosen', async (path, loader) => {
    seasonsAnswer()
    mountLikeProduction(path)
    await waitFor(() => expect(loader()).toHaveBeenLastCalledWith(2026))

    fireEvent.click(seasonTrigger())
    fireEvent.click(await screen.findByRole('button', { name: /2027/ }))

    await waitFor(() => expect(loader()).toHaveBeenLastCalledWith(2027))
    expect(seasonTrigger()).toHaveTextContent('Temporada 2027')
    expect(seasonTrigger()).toHaveFocus()
    expect(window.localStorage.getItem('ubl.admin.season')).toBe('2027')
  })

  it('remembers the choice for this viewer while that season exists', async () => {
    window.localStorage.setItem('ubl.admin.season', '2025')
    seasonsAnswer()
    mountLikeProduction('/admin/equipos')

    await waitFor(() =>
      expect(queries.loadSeasonsAndCompetitions).toHaveBeenCalled(),
    )
    expect(seasonTrigger()).toHaveTextContent('Temporada 2025')
    expect(queries.loadTeamsPage).toHaveBeenLastCalledWith(2025)
  })

  it('drops a remembered season the database no longer has', async () => {
    window.localStorage.setItem('ubl.admin.season', '2031')
    seasonsAnswer()
    mountLikeProduction('/admin/equipos')

    await waitFor(() => expect(seasonTrigger()).toHaveTextContent('2026'))
    await waitFor(() =>
      expect(queries.loadTeamsPage).toHaveBeenLastCalledWith(2026),
    )
  })

  it('works on the seed year when the database cannot answer', async () => {
    window.localStorage.setItem('ubl.admin.season', '2025')
    mountLikeProduction('/admin/equipos')

    fireEvent.click(seasonTrigger())
    expect(
      await screen.findByText(/no pudimos leer las temporadas/i),
    ).toHaveTextContent('El panel trabaja sobre 2026.')
    expect(seasonTrigger()).toHaveTextContent('Temporada 2026')
    await waitFor(() =>
      expect(queries.loadTeamsPage).toHaveBeenLastCalledWith(2026),
    )
  })

  it('leads the general administrator to Temporadas to load the next one', async () => {
    seasonsAnswer()
    mountLikeProduction('/admin/manual')

    fireEvent.click(seasonTrigger())
    fireEvent.click(
      screen.getByRole('link', { name: 'Cargar próxima temporada' }),
    )

    expect(seasonTrigger()).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.getByRole('heading', { name: 'Temporadas y competencias' }),
    ).toBeVisible()
  })

  it.each(['sporting_management', 'communications'] as const)(
    'offers %s no way to create a season',
    async (role) => {
      session.role = role
      seasonsAnswer()
      mountLikeProduction('/admin/manual')

      fireEvent.click(seasonTrigger())
      await screen.findByRole('list', { name: 'Temporadas cargadas' })

      expect(
        screen.queryByRole('link', { name: 'Cargar próxima temporada' }),
      ).toBeNull()
    },
  )
})
