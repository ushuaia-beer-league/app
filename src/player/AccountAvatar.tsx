import { useCallback, useRef, useState } from 'react'
import type { StringKey } from '../i18n/language'
import { useT } from '../i18n/useLanguage'
import { PlayerLoadError } from './PlayerLoadError'
import {
  chooseCatalogueAvatar,
  chooseOwnPhoto,
  clearAvatar,
  deleteAvatarPhoto,
  loadAvatarCatalogue,
  loadMyAvatar,
  uploadAvatarPhoto,
  type AccountAvatar,
  type CatalogueAvatar,
} from './avatarQueries'
import {
  AVATAR_PHOTO_MAX_BYTES,
  AVATAR_PHOTO_TYPES,
  avatarPhotoRejection,
  initialsOf,
  squareAvatarPhoto,
} from './avatars'
import { playerErrorCode } from './playerAccounts'
import { usePlayerResource } from './usePlayerResource'
import './avatar.css'

/**
 * The picture of an account, or its initials when it has none, when the image
 * cannot be read, or while it loads. `label` is the image's text alternative;
 * leave it out where the name is already written beside the badge.
 */
export function AvatarBadge({
  avatar,
  name,
  label,
  size = 'small',
}: {
  avatar: AccountAvatar
  name: string
  label?: string
  size?: 'small' | 'large'
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const className = `avatar-badge avatar-badge--${size}`
  if (avatar && avatar.url !== brokenUrl)
    return (
      <img
        className={`${className} avatar-badge--${avatar.kind}`}
        src={avatar.url}
        alt={label ?? ''}
        onError={() => setBrokenUrl(avatar.url)}
      />
    )
  return (
    <span className={`${className} avatar-badge--initials`} aria-hidden="true">
      {initialsOf(name)}
    </span>
  )
}

/** The account as its owner sees it at the top of Mi cuenta, with its avatar. */
export function AccountHeader({
  userId,
  name,
  username,
}: {
  userId: string
  name: string
  username: string
}) {
  const t = useT()
  const load = useCallback(() => loadMyAvatar(userId), [userId])
  const current = usePlayerResource(load)
  const [editing, setEditing] = useState(false)
  const avatar = current.data ?? null

  return (
    <section className="player-card account-header">
      <div className="account-header__identity">
        <AvatarBadge
          avatar={avatar}
          name={name}
          size="large"
          label={
            avatar?.kind === 'catalogue'
              ? avatar.name
              : avatar?.kind === 'photo'
                ? t('Tu foto')
                : undefined
          }
        />
        <div>
          <h2>{name}</h2>
          <p className="player-muted">@{username}</p>
        </div>
      </div>
      {current.failed && (
        <div className="player-actions">
          <p role="alert">{t('No pudimos cargar tu avatar.')}</p>
          <button
            className="player-action player-action--quiet"
            type="button"
            onClick={current.reload}
          >
            {t('Reintentar')}
          </button>
        </div>
      )}
      {editing ? (
        <AvatarPicker
          userId={userId}
          current={avatar}
          onChanged={current.reload}
          onClose={() => setEditing(false)}
        />
      ) : (
        <button
          className="player-action player-action--quiet"
          type="button"
          disabled={current.loading}
          onClick={() => setEditing(true)}
        >
          {t('Cambiar avatar')}
        </button>
      )}
    </section>
  )
}

function AvatarPicker({
  userId,
  current,
  onChanged,
  onClose,
}: {
  userId: string
  current: AccountAvatar
  onChanged: () => void
  onClose: () => void
}) {
  const t = useT()
  const catalogue = usePlayerResource(loadAvatarCatalogue)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<StringKey | null>(null)
  const [notice, setNotice] = useState<StringKey | null>(null)
  /** The previous photo stayed in the bucket after the avatar moved away from it. */
  const [photoLeft, setPhotoLeft] = useState(false)
  const filePicker = useRef<HTMLInputElement>(null)

  async function act(work: () => Promise<StringKey | null>) {
    if (busy) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const done = await work()
      if (done) {
        setNotice(done)
        onChanged()
      }
    } finally {
      setBusy(false)
    }
  }

  /** The photo is personal data: once nothing shows it, it goes. */
  async function dropPhoto() {
    try {
      await deleteAvatarPhoto(userId)
      setPhotoLeft(false)
    } catch {
      setPhotoLeft(true)
    }
  }

  const choose = (avatar: CatalogueAvatar) =>
    act(async () => {
      try {
        await chooseCatalogueAvatar(avatar.id)
      } catch (failure) {
        if (playerErrorCode(failure) === '22023') {
          setError('Ese avatar ya no está disponible. Elegí otro.')
          catalogue.reload()
        } else setError('No pudimos guardar tu avatar. Probá de nuevo.')
        return null
      }
      if (current?.kind === 'photo') await dropPhoto()
      return 'Tu avatar quedó guardado.'
    })

  const upload = (file: File) =>
    act(async () => {
      const rejection = avatarPhotoRejection(file)
      if (rejection) {
        setError(rejection)
        return null
      }
      let photo: Blob
      try {
        photo = await squareAvatarPhoto(file)
      } catch {
        setError('No pudimos preparar la foto. Probá con otra.')
        return null
      }
      if (photo.size > AVATAR_PHOTO_MAX_BYTES) {
        setError(
          'La foto sigue pesando demasiado después de reducirla. Probá con otra.',
        )
        return null
      }
      try {
        await uploadAvatarPhoto(userId, photo)
      } catch {
        setError('No pudimos subir la foto. Tu avatar anterior sigue igual.')
        return null
      }
      try {
        await chooseOwnPhoto()
      } catch {
        setError('No pudimos guardar tu avatar. Probá de nuevo.')
        return null
      }
      setPhotoLeft(false)
      return 'Tu avatar quedó guardado.'
    })

  const remove = () =>
    act(async () => {
      try {
        await clearAvatar()
      } catch {
        setError('No pudimos quitar tu avatar. Probá de nuevo.')
        return null
      }
      if (current?.kind === 'photo') await dropPhoto()
      return 'Quitamos tu avatar.'
    })

  return (
    <div className="avatar-picker">
      <h3>{t('Elegí un avatar')}</h3>
      {catalogue.failed && <PlayerLoadError onRetry={catalogue.reload} />}
      {catalogue.loading && <p role="status">{t('Cargando avatares…')}</p>}
      {catalogue.data?.length === 0 && (
        <p>{t('La liga todavía no cargó avatares. Podés subir tu foto.')}</p>
      )}
      {catalogue.data && catalogue.data.length > 0 && (
        <ul className="avatar-choices">
          {catalogue.data.map((avatar) => (
            <li key={avatar.id}>
              <button
                className="avatar-choice"
                type="button"
                aria-pressed={
                  current?.kind === 'catalogue' && current.id === avatar.id
                }
                disabled={busy}
                onClick={() => void choose(avatar)}
              >
                <img className="avatar-choice__image" src={avatar.url} alt="" />
                <span>{avatar.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="player-actions">
        <button
          className="player-action"
          type="button"
          disabled={busy}
          onClick={() => filePicker.current?.click()}
        >
          {t('Subir mi foto')}
        </button>
        <input
          ref={filePicker}
          className="avatar-picker__file"
          type="file"
          accept={AVATAR_PHOTO_TYPES.join(',')}
          aria-label={t('Elegí tu foto')}
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Cleared so picking the same file again is a new pick.
            event.target.value = ''
            if (file) void upload(file)
          }}
        />
        {current && (
          <button
            className="player-action player-action--quiet"
            type="button"
            disabled={busy}
            onClick={() => void remove()}
          >
            {t('Quitar avatar')}
          </button>
        )}
        <button
          className="player-action player-action--quiet"
          type="button"
          disabled={busy}
          onClick={onClose}
        >
          {t('Listo')}
        </button>
      </div>
      <p className="player-muted">
        {t(
          'Tu foto la ven solo vos y la administración de la liga. Se guarda recortada en un cuadrado chico.',
        )}
      </p>
      {busy && <p role="status">{t('Guardando tu avatar…')}</p>}
      {notice && <p role="status">{t(notice)}</p>}
      {error && <p role="alert">{t(error)}</p>}
      {photoLeft && (
        <div className="player-actions">
          <p role="alert">
            {t(
              'Tu foto anterior sigue guardada en privado: no pudimos borrarla.',
            )}
          </p>
          <button
            className="player-action player-action--quiet"
            type="button"
            disabled={busy}
            onClick={() =>
              void act(async () => {
                await dropPhoto()
                return null
              })
            }
          >
            {t('Borrar mi foto')}
          </button>
        </div>
      )}
    </div>
  )
}
