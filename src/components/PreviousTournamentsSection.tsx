import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import type { StringKey } from '../i18n/es'
import { fill } from '../i18n/language'
import { useT } from '../i18n/useLanguage'
import { pathForTab } from '../utils/site-routes'
import { Section } from './Section'
import './PreviousTournamentsSection.css'

type PreviousTournamentsSectionProps = {
  /**
   * The year of the season the site holds, which is the tournament the new call
   * folds away. Absent while the season loads, and then there is nothing to
   * fold yet.
   */
  season?: number
}

/**
 * The pages that season already has. Links to the addresses that exist, never
 * new ones: a shared link to `/ligas/posiciones` has to keep landing on the
 * same table whether or not the home has folded the season away.
 */
const SEASON_PAGES: readonly { label: StringKey; to: string }[] = [
  { label: 'Fixture', to: pathForTab('fixture') },
  { label: 'Posiciones', to: pathForTab('standings') },
  { label: 'Goleadores', to: pathForTab('scoring') },
  { label: 'Arqueros', to: pathForTab('goalkeeping') },
  { label: 'Playoffs', to: pathForTab('playoffs') },
  { label: 'Equipos', to: '/equipos' },
]

/**
 * "Torneos anteriores": the season that is ending, folded into one box.
 *
 * The owner's words: the previous tournament becomes a box, a bubble, that
 * opens like a dropdown, inside a sector of old tournaments. It is a disclosure
 * and not a menu, so a button that says whether it is open and the panel it
 * controls, and the links inside are ordinary links a keyboard reaches in
 * order. Closed by default, because the point of folding it is that the coming
 * tournaments are what the home leads with.
 *
 * Only the season the site holds is listed. Earlier years have no fixture or
 * tables on the site, and a bubble that opens onto nothing would be a promise
 * the page cannot keep.
 */
export function PreviousTournamentsSection({
  season,
}: PreviousTournamentsSectionProps) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const panelId = useId()

  if (season === undefined) return null

  return (
    <Section
      id="anteriores"
      eyebrow={t('Lo que ya se jugó')}
      title={t('Torneos anteriores')}
      tone="alt"
    >
      <ul className="previous">
        <li className="previous__item">
          <button
            aria-controls={panelId}
            aria-expanded={open}
            className="previous__bubble"
            onClick={() => setOpen((current) => !current)}
            type="button"
          >
            <span className="previous__year">
              {fill(t('Temporada {year}'), { year: season })}
            </span>
            <span className="previous__hint">
              {t('Fixture, tablas y equipos')}
            </span>
            <span className="previous__chevron" aria-hidden="true" />
          </button>

          <div className="previous__panel" hidden={!open} id={panelId}>
            <ul className="previous__links">
              {SEASON_PAGES.map((page) => (
                <li key={page.to}>
                  <Link className="previous__link" to={page.to}>
                    {t(page.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </li>
      </ul>
    </Section>
  )
}
