import { useEffect, useRef } from 'react'
import { Link, matchPath, useLocation } from 'react-router-dom'
import { can } from './useAdminSession'
import type { AdminRole } from './useAdminSession'
import { useDropdown } from './useDropdown'

type Area = Parameters<typeof can>[1]

interface NavItem {
  to: string
  label: string
  area: Area | null
  /** Another path that belongs to this link, for marking its group current. */
  also?: string
}

/**
 * The menu, in the three groups the league asked for. `area` is the permission
 * a link needs, or null when every role may open it; a group with nothing the
 * role can open is not drawn. Hiding a link is a courtesy: the routes and the
 * database are what refuse.
 */
const NAV_GROUPS: readonly { title: string; items: readonly NavItem[] }[] = [
  {
    title: 'Partidos',
    items: [
      {
        to: '/admin',
        label: 'Lista de partidos',
        area: null,
        also: '/admin/partidos/*',
      },
      { to: '/admin/equipos', label: 'Equipos', area: 'sport' },
      { to: '/admin/fixture', label: 'Fixture', area: 'sport' },
      { to: '/admin/categorias', label: 'Categorías', area: 'sport' },
    ],
  },
  {
    title: 'Marketing',
    items: [
      { to: '/admin/sponsors', label: 'Sponsors', area: 'content' },
      { to: '/admin/fotos', label: 'Fotos', area: 'content' },
      { to: '/admin/textos', label: 'Textos', area: 'content' },
      { to: '/admin/contacto', label: 'Contacto', area: 'content' },
      { to: '/admin/avatares', label: 'Avatares', area: 'content' },
      // Every role may look: whether the site is used is not a sporting
      // decision and not a content one.
      { to: '/admin/visitas', label: 'Visitas', area: null },
    ],
  },
  {
    title: 'Administración',
    items: [
      { to: '/admin/vinculaciones', label: 'Vinculaciones', area: 'sport' },
      { to: '/admin/temporadas', label: 'Temporadas', area: 'league' },
      { to: '/admin/convocatorias', label: 'Convocatorias', area: 'league' },
      { to: '/admin/plantillas', label: 'Plantillas', area: 'league' },
      {
        to: '/admin/cuentas-corrientes',
        label: 'Cuentas corrientes',
        area: 'league',
      },
      {
        to: '/admin/administradores',
        label: 'Administradores',
        area: 'league',
      },
      // Asked for by the operator with free access: knowing is not a permission.
      { to: '/admin/manual', label: 'Manual', area: null },
    ],
  },
]

/** Long enough to cross the seam between a trigger and its panel. */
const HOVER_CLOSE_MS = 150

/**
 * Whether a link is the screen on show. Computed here rather than left to
 * NavLink, whose `end` refuses `/admin/` (where signing in lands) for `/admin`;
 * `matchPath` accepts the trailing slash.
 */
function isOpenScreen(item: NavItem, pathname: string) {
  return (
    matchPath({ path: item.to, end: item.to === '/admin' }, pathname) !== null
  )
}

/** Whether a link's group holds the screen on show, the match sheet included. */
function isInGroup(item: NavItem, pathname: string) {
  return (
    isOpenScreen(item, pathname) ||
    (item.also !== undefined && matchPath(item.also, pathname) !== null)
  )
}

/**
 * A disclosure per group, not an ARIA menu: the panels hold ordinary links,
 * reached with Tab. A pointer opens a panel by resting on its group, with a
 * short grace period so crossing the seam into the panel does not close it.
 */
export function AdminNav({ role }: { role: AdminRole }) {
  const { pathname } = useLocation()
  const {
    openKey,
    openedBy,
    rootRef,
    open,
    close,
    closeHovered,
    toggle,
    registerTrigger,
    onBlur,
  } = useDropdown<HTMLElement, string>()
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelClose = () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    closeTimer.current = null
  }

  useEffect(() => cancelClose, [])

  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => item.area === null || can(role, item.area),
    ),
  })).filter((group) => group.items.length > 0)

  return (
    <nav
      className="admin__nav"
      aria-label="Secciones del panel"
      ref={rootRef}
      onBlur={onBlur}
    >
      {groups.map((group) => {
        const panelId = `admin-nav-${group.title.toLowerCase()}`
        const expanded = openKey === group.title
        const current = group.items.some((item) => isInGroup(item, pathname))

        return (
          <div
            className="admin__nav-group"
            key={group.title}
            onMouseEnter={() => {
              cancelClose()
              if (!expanded) open(group.title, 'hover')
            }}
            onMouseLeave={() => {
              if (openedBy !== 'hover') return
              cancelClose()
              closeTimer.current = setTimeout(() => {
                closeTimer.current = null
                closeHovered()
              }, HOVER_CLOSE_MS)
            }}
          >
            <button
              type="button"
              className="admin__nav-trigger"
              aria-expanded={expanded}
              aria-controls={panelId}
              aria-current={current ? 'true' : undefined}
              ref={registerTrigger(group.title)}
              onClick={() => {
                cancelClose()
                toggle(group.title)
              }}
            >
              {group.title}
            </button>
            <ul
              className="admin__nav-panel"
              id={panelId}
              aria-label={group.title}
              hidden={!expanded}
            >
              {group.items.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={
                      isOpenScreen(item, pathname) ? 'active' : undefined
                    }
                    aria-current={
                      isOpenScreen(item, pathname) ? 'page' : undefined
                    }
                    onClick={close}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </nav>
  )
}
