import type { StringKey } from '../i18n/es'
import { fill } from '../i18n/language'
import { useLanguage } from '../i18n/useLanguage'
import { formatPesos } from '../utils/money'
import type {
  TournamentCall,
  TournamentCallStatus,
  TournamentGender,
} from '../utils/tournament-phase'
import { competitionLabel } from './competitions'
import { formatDate } from './dates'
import { VENUES } from './fixture-lines'
import { Section } from './Section'
import './UpcomingTournamentsSection.css'

type UpcomingTournamentsSectionProps = {
  /** Already chosen and ordered by `tournamentPhase()`; this only draws them. */
  tournaments: readonly TournamentCall[]
}

/** What a visitor needs to know about where registration stands. */
const STATUS_LABELS: Partial<Record<TournamentCallStatus, StringKey>> = {
  open: 'Inscripción abierta',
  closed: 'Inscripción cerrada',
  started: 'En curso',
}

/** The gender condition, in the visitor's language. */
const GENDER_LABELS: Record<TournamentGender, StringKey> = {
  mixed: 'Mixto',
  women: 'Femenino',
}

/**
 * Where, as the league wrote it: the cabecera by its name, any other place as
 * typed, both when the league gave both, and nothing when it gave neither, so
 * the caller can say the place is still to be confirmed.
 */
function placeOf(call: TournamentCall): string | null {
  const parts = [
    call.venue === null ? null : VENUES[call.venue],
    call.venueNote?.trim() || null,
  ].filter((part): part is string => part !== null)

  return parts.length === 0 ? null : parts.join(' · ')
}

/**
 * The tournaments the league has called and not yet finished: start date, name
 * and place, which is what the league asked the home to say. A date or a place
 * the league has not fixed is shown as a gap in words, never left blank and
 * never guessed.
 *
 * The name is data, the league's own, and is never translated.
 *
 * The conditions the league publishes with a call (its gender condition, its
 * size and the deposit to enter) are shown when set and left out when not:
 * unlike the date and the place, nobody asked the home to announce them as
 * pending.
 */
export function UpcomingTournamentsSection({
  tournaments,
}: UpcomingTournamentsSectionProps) {
  const { t, language } = useLanguage()

  if (tournaments.length === 0) return null

  return (
    <Section id="torneos" eyebrow={t('Se viene')} title={t('Próximos torneos')}>
      <ul className="upcoming">
        {tournaments.map((call) => {
          const status = STATUS_LABELS[call.status]
          const place = placeOf(call)

          return (
            <li className="upcoming__card" key={call.id}>
              {(status !== undefined || call.competitionKey !== null) && (
                <p className="upcoming__tags">
                  {status !== undefined && (
                    <span
                      className={`upcoming__status upcoming__status--${call.status}`}
                    >
                      {t(status)}
                    </span>
                  )}
                  {call.competitionKey !== null && (
                    <span
                      className={`upcoming__competition upcoming__competition--${call.competitionKey}`}
                    >
                      {competitionLabel(call.competitionKey)}
                    </span>
                  )}
                </p>
              )}

              <h3 className="upcoming__name">{call.name}</h3>

              <dl className="upcoming__facts">
                <div className="upcoming__fact">
                  <dt>{t('Comienza')}</dt>
                  <dd
                    className={
                      call.startsOn === null ? 'upcoming__gap' : undefined
                    }
                  >
                    {call.startsOn === null
                      ? t('Fecha a confirmar')
                      : formatDate(call.startsOn)}
                  </dd>
                </div>
                <div className="upcoming__fact">
                  <dt>{t('Dónde')}</dt>
                  <dd className={place === null ? 'upcoming__gap' : undefined}>
                    {place ?? t('Lugar a confirmar')}
                  </dd>
                </div>
                {call.registrationClosesOn !== null && (
                  <div className="upcoming__fact">
                    <dt>{t('Inscripción hasta')}</dt>
                    <dd>{formatDate(call.registrationClosesOn)}</dd>
                  </div>
                )}
                {call.gender !== null && (
                  <div className="upcoming__fact">
                    <dt>{t('Modalidad')}</dt>
                    <dd>{t(GENDER_LABELS[call.gender])}</dd>
                  </div>
                )}
                {call.totalPlayers !== null && (
                  <div className="upcoming__fact">
                    <dt>{t('Cupo')}</dt>
                    <dd>
                      {fill(t('{n} jugadores'), { n: call.totalPlayers })}
                    </dd>
                  </div>
                )}
                {call.depositCents !== null && (
                  <div className="upcoming__fact">
                    <dt>{t('Seña')}</dt>
                    <dd>{formatPesos(call.depositCents, language)}</dd>
                  </div>
                )}
              </dl>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
