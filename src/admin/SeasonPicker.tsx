import { NavLink } from 'react-router-dom'
import { SEASON_STATUS_NAMES } from './seasonsDraft'
import type { AdminSeason } from './useAdminSeason'
import { useDropdown } from './useDropdown'

const PANEL_ID = 'admin-season-panel'

interface SeasonPickerProps {
  season: AdminSeason
  /** Whether this role may create a season, which only Temporadas does. */
  canCreate: boolean
}

/**
 * The season every season-scoped screen works on, chosen from the seasons the
 * database has. Creating the next one is not done here: the option leads to
 * Temporadas, whose form is the only one that writes a season.
 */
export function SeasonPicker({ season, canCreate }: SeasonPickerProps) {
  const { openKey, rootRef, close, dismiss, toggle, registerTrigger, onBlur } =
    useDropdown<HTMLDivElement, 'season'>()
  const expanded = openKey === 'season'

  return (
    <div className="admin__season" ref={rootRef} onBlur={onBlur}>
      <button
        type="button"
        className="admin__season-trigger"
        aria-expanded={expanded}
        aria-controls={PANEL_ID}
        ref={registerTrigger('season')}
        onClick={() => toggle('season')}
      >
        <span className="admin__season-label">Temporada</span> {season.year}
      </button>

      <div className="admin__season-panel" id={PANEL_ID} hidden={!expanded}>
        {season.because !== null && (
          <p className="admin__season-note" role="status">
            No pudimos leer las temporadas ({season.because}). El panel trabaja
            sobre {season.year}.
          </p>
        )}
        {season.seasons === null && season.because === null && (
          <p className="admin__season-note">Cargando las temporadas…</p>
        )}
        {season.seasons !== null && season.seasons.length > 0 && (
          <ul aria-label="Temporadas cargadas">
            {season.seasons.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="admin__season-option"
                  aria-pressed={row.year === season.year}
                  onClick={() => {
                    season.choose(row.year)
                    dismiss('season')
                  }}
                >
                  {row.year}
                  <span className="admin__season-status">
                    {SEASON_STATUS_NAMES[row.status]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {canCreate && (
          <NavLink
            className="admin__season-new"
            to="/admin/temporadas"
            onClick={close}
          >
            Cargar próxima temporada
          </NavLink>
        )}
      </div>
    </div>
  )
}
