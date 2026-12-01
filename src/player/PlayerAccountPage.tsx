import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { SiteNav } from '../components/SiteNav'
import { SiteFooter } from '../components/SiteFooter'
import { localLeagueSignIn } from '../hooks/localLeagueSignIn'
import { useLeagueSession } from '../hooks/useLeagueSession'
import { fill, type StringKey } from '../i18n/language'
import { useT } from '../i18n/useLanguage'
import { AccountHeader } from './AccountAvatar'
import { PlayerDashboard } from './PlayerDashboard'
import { PlayerLoadError } from './PlayerLoadError'
import { PlayerPicker } from './PlayerPicker'
import {
  loadPlayerAccount,
  loadPlayerCatalog,
  playerErrorCode,
  registerPlayer,
  requestPlayerLink,
  type PlayerCandidate,
  type RegistrationRole,
} from './playerAccounts'
import { hasPlayerRegistration } from './memberDirectoryQueries'
import {
  joinSportPositions,
  MAX_SPORT_POSITIONS,
  SPORT_LEVELS,
  SPORT_POSITIONS,
} from './sportLevels'
import { usePlayerResource } from './usePlayerResource'
import './player-account.css'

export function PlayerAccountPage() {
  const t = useT()
  const { status, signIn, signOut, retry, error } =
    useLeagueSession('mi-cuenta')
  const localSignIn = localLeagueSignIn(
    'mi-cuenta',
    window.location.hostname,
    import.meta.env,
  )

  useEffect(() => {
    document.title = `${t('Mi cuenta')} · Ushuaia Beer League`
  }, [t])

  return (
    <>
      <a className="skip-link" href="#contenido">
        {t('Saltar al contenido')}
      </a>
      <SiteNav />
      <main className="player-page" id="contenido">
        <header className="player-page__header">
          <h1>{t('Mi cuenta')}</h1>
          {status.state === 'signed-in' && (
            <button
              className="player-action player-action--quiet"
              type="button"
              onClick={() => void signOut()}
            >
              {t('Cerrar sesión')}
            </button>
          )}
        </header>
        {error && (
          <p role="alert">
            {t(
              error === 'sign-in'
                ? 'No pudimos iniciar sesión.'
                : 'No pudimos cerrar la sesión.',
            )}
          </p>
        )}
        {status.state === 'loading' && (
          <p role="status">{t('Verificando tu sesión…')}</p>
        )}
        {status.state === 'unconfigured' && (
          <p role="alert">{t('El acceso a las cuentas no está disponible.')}</p>
        )}
        {status.state === 'failed' && <PlayerLoadError onRetry={retry} />}
        {status.state === 'signed-out' && (
          <section className="player-card">
            <p>
              {t('Entrá para vincular tu ficha y ver tu historial en la liga.')}
            </p>
            {localSignIn ? (
              <a className="player-action" href={localSignIn}>
                {t('Entrar como jugador de prueba')}
              </a>
            ) : (
              <button
                className="player-action"
                type="button"
                onClick={() => void signIn()}
              >
                {t('Ingresar con Google')}
              </button>
            )}
          </section>
        )}
        {status.state === 'signed-in' && (
          <SignedInAccount
            key={status.session.user.id}
            userId={status.session.user.id}
            email={status.session.user.email}
          />
        )}
      </main>
      <SiteFooter />
    </>
  )
}

function SignedInAccount({
  userId,
  email,
}: {
  userId: string
  email?: string
}) {
  const t = useT()
  const load = useCallback(async () => {
    const player = await loadPlayerAccount(userId)
    const hasRegistration = player.account
      ? await hasPlayerRegistration(userId)
      : false
    return { ...player, hasRegistration }
  }, [userId])
  const { data, loading, failed, reload } = usePlayerResource(load)
  const [search, setSearch] = useState(true)
  const [completeDetails, setCompleteDetails] = useState(false)

  if (failed) return <PlayerLoadError onRetry={reload} />
  if (loading || !data) return <p role="status">{t('Cargando tu cuenta…')}</p>
  if (!data.account)
    return <Registration userId={userId} email={email} onRegistered={reload} />

  const { account, request } = data
  if (!data.hasRegistration && completeDetails)
    return (
      <Registration
        userId={userId}
        email={email}
        account={account}
        onCancel={() => setCompleteDetails(false)}
        onRegistered={() => {
          setCompleteDetails(false)
          reload()
        }}
      />
    )
  const complete = !data.hasRegistration && (
    <button
      type="button"
      className="player-action player-action--quiet"
      onClick={() => setCompleteDetails(true)}
    >
      {t('Completar mis datos')}
    </button>
  )
  const header = (
    <AccountHeader
      userId={userId}
      name={account.full_name}
      username={account.username}
    />
  )
  if (account.player_id)
    return (
      <div className="player-dashboard" key={account.player_id}>
        {header}
        {complete}
        <PlayerDashboard playerId={account.player_id} />
      </div>
    )

  return (
    <div className="player-dashboard">
      {header}
      <section className="player-card">
        {complete}
        {request?.status === 'pending' ? (
          <>
            <h3>{t('Solicitud pendiente')}</h3>
            <p>
              {request.player?.full_name
                ? fill(t('La liga está revisando tu solicitud para {name}.'), {
                    name: request.player.full_name,
                  })
                : t('La liga está revisando tu solicitud.')}
            </p>
            <button
              className="player-action player-action--quiet"
              type="button"
              onClick={reload}
            >
              {t('Actualizar estado')}
            </button>
          </>
        ) : (
          <>
            {request?.status === 'rejected' && (
              <p>
                {t(
                  'Tu última solicitud fue rechazada. Podés buscar otra ficha.',
                )}
              </p>
            )}
            {search ? (
              <ClaimPicker
                name={account.full_name}
                onRequested={reload}
                onSkip={() => setSearch(false)}
              />
            ) : (
              <>
                <p>
                  {t(
                    'Tu cuenta está lista. La liga también puede vincular tu ficha desde administración.',
                  )}
                </p>
                <button
                  className="player-action"
                  type="button"
                  onClick={() => setSearch(true)}
                >
                  {t('Buscar mi ficha')}
                </button>
                <button
                  className="player-action player-action--quiet"
                  type="button"
                  onClick={reload}
                >
                  {t('Actualizar estado')}
                </button>
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}

const REGISTRATION_ROLES = [
  { value: 'player', label: 'Jugador' },
  { value: 'substitute', label: 'Suplente' },
] as const satisfies readonly { value: RegistrationRole; label: StringKey }[]

function Registration({
  userId,
  email,
  account,
  onCancel,
  onRegistered,
}: {
  userId: string
  email?: string
  account?: { username: string; full_name: string }
  onCancel?: () => void
  onRegistered: () => void
}) {
  const t = useT()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<StringKey | null>(null)
  const [positions, setPositions] = useState<readonly string[]>([])
  const [role, setRole] = useState<RegistrationRole | null>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const fields = new FormData(event.currentTarget)
    const username = String(fields.get('username') ?? '')
      .trim()
      .toLowerCase()
    const fullName = String(fields.get('fullName') ?? '').trim()
    if (!/^[a-z0-9_][a-z0-9_-]{2,29}$/.test(username) || fullName.length < 2) {
      setError('Revisá el nombre completo y el nombre de usuario.')
      return
    }
    const field = (name: string) => String(fields.get(name) ?? '').trim()
    const details = {
      document: field('document'),
      birthDate: field('birthDate'),
      phone: field('phone'),
      position: joinSportPositions(positions),
      sportLevel: field('sportLevel'),
      tournament: field('tournament'),
      declaredMember: field('member') === 'yes',
      substituteIfFull: role === 'player' && fields.has('substituteIfFull'),
      wantsReferee: fields.has('wantsReferee'),
      wantsTable: fields.has('wantsTable'),
    }
    if (
      !role ||
      !details.document ||
      !details.birthDate ||
      !details.phone ||
      positions.length < 1 ||
      positions.length > MAX_SPORT_POSITIONS ||
      !SPORT_LEVELS.some((level) => level.value === details.sportLevel) ||
      !details.tournament ||
      !field('member')
    ) {
      setError('Completá todos los datos del registro.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await registerPlayer(userId, username, fullName, {
        ...details,
        registrationRole: role,
      })
      onRegistered()
    } catch (failure) {
      setError(
        playerErrorCode(failure) === '23505'
          ? 'Ese nombre de usuario ya está en uso.'
          : 'No pudimos crear tu cuenta.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="player-card" onSubmit={(event) => void submit(event)}>
      <h2>{t(account ? 'Completar mis datos' : 'Creá tu cuenta')}</h2>
      <label>
        {t('Nombre completo')}
        <input
          name="fullName"
          defaultValue={account?.full_name}
          readOnly={Boolean(account)}
          autoComplete="name"
          required
          minLength={2}
          maxLength={100}
          disabled={saving}
        />
      </label>
      <label>
        {t('Nombre de usuario')}
        <input
          name="username"
          defaultValue={account?.username}
          readOnly={Boolean(account)}
          autoComplete="username"
          autoCapitalize="none"
          required
          minLength={3}
          maxLength={30}
          aria-describedby="player-username-format"
          disabled={saving}
        />
      </label>
      <p id="player-username-format">
        {t(
          'Usá entre 3 y 30 letras sin tildes, números, guiones o guiones bajos.',
        )}
      </p>
      {email && (
        <label>
          {t('Correo electrónico')}
          <input type="email" autoComplete="email" value={email} readOnly />
        </label>
      )}
      <label>
        {t('Documento')}
        <input
          name="document"
          required
          minLength={5}
          maxLength={20}
          pattern="[A-Za-z0-9.\-]{5,20}"
          disabled={saving}
        />
      </label>
      <label>
        {t('Fecha de nacimiento')}
        <input
          name="birthDate"
          type="date"
          autoComplete="bday"
          min="1900-01-01"
          required
          disabled={saving}
        />
      </label>
      <label>
        {t('Teléfono')}
        <input
          name="phone"
          type="tel"
          autoComplete="tel"
          minLength={7}
          maxLength={24}
          required
          disabled={saving}
        />
      </label>
      <fieldset className="player-choices" disabled={saving}>
        <legend>{t('Me anoto como')}</legend>
        {REGISTRATION_ROLES.map((option) => (
          <label key={option.value} className="player-checkbox">
            <input
              type="radio"
              name="registrationRole"
              value={option.value}
              checked={role === option.value}
              required
              onChange={() => setRole(option.value)}
            />{' '}
            {t(option.label)}
          </label>
        ))}
        {role === 'player' && (
          <label className="player-checkbox">
            <input type="checkbox" name="substituteIfFull" />{' '}
            {t('Si no hay cupo, quiero quedar como suplente')}
          </label>
        )}
      </fieldset>
      <fieldset className="player-choices" disabled={saving}>
        <legend>{t('También quiero colaborar (opcional)')}</legend>
        <label className="player-checkbox">
          <input type="checkbox" name="wantsReferee" />{' '}
          {t('Quiero ser árbitro')}
        </label>
        <label className="player-checkbox">
          <input type="checkbox" name="wantsTable" /> {t('Quiero ser mesa')}
        </label>
      </fieldset>
      <fieldset className="player-choices" disabled={saving}>
        <legend>{t('Posición deportiva (hasta dos)')}</legend>
        {SPORT_POSITIONS.map((position) => {
          const checked = positions.includes(position.value)
          return (
            <label key={position.value} className="player-checkbox">
              <input
                type="checkbox"
                name="position"
                value={position.value}
                checked={checked}
                disabled={!checked && positions.length >= MAX_SPORT_POSITIONS}
                onChange={() =>
                  setPositions((current) =>
                    checked
                      ? current.filter((value) => value !== position.value)
                      : [...current, position.value],
                  )
                }
              />{' '}
              {t(position.label)}
            </label>
          )
        })}
      </fieldset>
      <label>
        {t('Nivel deportivo')}
        <select name="sportLevel" defaultValue="" required disabled={saving}>
          <option value="" disabled>
            {t('Elegí una opción')}
          </option>
          {SPORT_LEVELS.map((level) => (
            <option key={level.value} value={level.value}>
              {t(level.label)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Torneo en el que participás')}
        <select name="tournament" defaultValue="" required disabled={saving}>
          <option value="" disabled>
            {t('Elegí una opción')}
          </option>
          <option value="beer">Beer League</option>
          <option value="wubl">Women’s Beer League</option>
          <option value="both">{t('Ambos torneos')}</option>
          <option value="none">{t('Ningún torneo')}</option>
        </select>
      </label>
      <label>
        {t('¿Ya sos socio activo de la liga?')}
        <select name="member" defaultValue="" required disabled={saving}>
          <option value="" disabled>
            {t('Elegí una opción')}
          </option>
          <option value="yes">{t('Sí')}</option>
          <option value="no">{t('No')}</option>
        </select>
      </label>
      <p>
        {t(
          'Crear una cuenta en la web no te hace socio. La liga verifica tu condición de socio.',
        )}
      </p>
      {error && <p role="alert">{t(error)}</p>}
      <div className="player-actions">
        <button className="player-action" type="submit" disabled={saving}>
          {t(account ? 'Guardar mis datos' : 'Crear cuenta')}
        </button>
        {onCancel && (
          <button
            type="button"
            className="player-action player-action--quiet"
            disabled={saving}
            onClick={onCancel}
          >
            {t('Cancelar')}
          </button>
        )}
      </div>
    </form>
  )
}

function ClaimPicker({
  name,
  onRequested,
  onSkip,
}: {
  name: string
  onRequested: () => void
  onSkip: () => void
}) {
  const t = useT()
  const catalog = usePlayerResource(loadPlayerCatalog)
  const [choice, setChoice] = useState<PlayerCandidate | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<StringKey | null>(null)

  async function submit() {
    if (!choice || saving) return
    setError(null)
    setSaving(true)
    try {
      await requestPlayerLink(choice.id)
      onRequested()
    } catch (failure) {
      const code = playerErrorCode(failure)
      if (code === '23505' || code === '42501') {
        onRequested()
      } else {
        setError(
          code === '22023'
            ? 'Esta ficha ya no está disponible.'
            : 'No pudimos enviar la solicitud.',
        )
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <h3>{t('Buscá tu ficha')}</h3>
      {catalog.failed && <PlayerLoadError onRetry={catalog.reload} />}
      {catalog.loading && <p role="status">{t('Buscando fichas…')}</p>}
      {catalog.data && !choice && (
        <PlayerPicker
          players={catalog.data.filter((player) => player.active)}
          initialQuery={name}
          onChoose={setChoice}
        />
      )}
      {choice && (
        <>
          <p>{fill(t('Ficha elegida: {name}'), { name: choice.full_name })}</p>
          <div className="player-actions">
            <button
              className="player-action"
              type="button"
              disabled={saving}
              onClick={() => void submit()}
            >
              {t('Esta ficha es mía')}
            </button>
            <button
              className="player-action player-action--quiet"
              type="button"
              disabled={saving}
              onClick={() => {
                setChoice(null)
                setError(null)
              }}
            >
              {t('Elegir otra ficha')}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{t(error)}</p>}
      <button
        className="player-action player-action--quiet"
        type="button"
        disabled={saving}
        onClick={onSkip}
      >
        {t('Seguir sin vincular')}
      </button>
    </>
  )
}
