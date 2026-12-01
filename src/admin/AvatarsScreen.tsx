import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import type { Result } from './adminQueries'
import {
  avatarNameProblem,
  movedAvatar,
  nextAvatarOrder,
  sortedAvatars,
  type AvatarOrderWrite,
  type AvatarRecord,
} from './avatarCatalogue'
import {
  addCatalogueAvatar,
  deleteCatalogueAvatar,
  loadAvatarCatalogueAdmin,
  renameCatalogueAvatar,
  saveCatalogueOrder,
  setCatalogueAvatarActive,
} from './avatarCatalogueQueries'
import { ACCEPTED_MEDIA_TYPES, mediaRejection, mediaUrl } from './mediaFiles'
import './contentPanel.css'
import './AvatarsScreen.css'

export interface AvatarsApi {
  load: () => Promise<Result<AvatarRecord[]>>
  add: (
    name: string,
    file: File,
    displayOrder: number,
  ) => Promise<Result<AvatarRecord>>
  rename: (id: string, name: string) => Promise<Result<null>>
  setActive: (id: string, active: boolean) => Promise<Result<null>>
  saveOrder: (writes: readonly AvatarOrderWrite[]) => Promise<Result<null>>
  remove: (avatar: AvatarRecord) => Promise<Result<{ fileLeft: boolean }>>
  imageUrl: (path: string) => string | null
}

const DATABASE: AvatarsApi = {
  load: loadAvatarCatalogueAdmin,
  add: addCatalogueAvatar,
  rename: renameCatalogueAvatar,
  setActive: setCatalogueAvatarActive,
  saveOrder: saveCatalogueOrder,
  remove: deleteCatalogueAvatar,
  imageUrl: mediaUrl,
}

type Outcome = { ok: boolean; text: string }

/**
 * The pictures players choose from in Mi cuenta. Every action is written the
 * moment it is made: the catalogue is short and each change stands on its own,
 * so there is no draft to lose.
 */
export function AvatarsScreen({ api = DATABASE }: { api?: AvatarsApi }) {
  const [page, setPage] = useState<Result<AvatarRecord[]> | null>(null)

  useEffect(() => {
    let current = true
    void api.load().then((result) => {
      if (current) setPage(result)
    })
    return () => {
      current = false
    }
  }, [api])

  if (page === null)
    return (
      <p className="admin__waiting" aria-live="polite">
        Cargando los avatares…
      </p>
    )
  if (!page.ok)
    return (
      <p className="admin__error" role="alert">
        No pudimos leer los avatares: {page.because}
      </p>
    )
  return <AvatarCatalogue api={api} initial={page.data} />
}

function AvatarCatalogue({
  api,
  initial,
}: {
  api: AvatarsApi
  initial: readonly AvatarRecord[]
}) {
  const [avatars, setAvatars] = useState(() => sortedAvatars(initial))
  const [names, setNames] = useState<Record<string, string>>({})
  const [newName, setNewName] = useState('')
  const [newFile, setNewFile] = useState<File | null>(null)
  /** Bumped to empty the file input after an avatar is added. */
  const [pickerKey, setPickerKey] = useState(0)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  const active = avatars.filter((avatar) => avatar.active).length
  const offered =
    active === 0
      ? 'ninguno se ofrece'
      : active === 1
        ? 'uno se ofrece'
        : `${active} se ofrecen`
  const newNameProblem = newName === '' ? null : avatarNameProblem(newName)

  async function run(work: () => Promise<Outcome>) {
    if (busy) return
    setBusy(true)
    setOutcome(null)
    try {
      setOutcome(await work())
    } finally {
      setBusy(false)
    }
  }

  const add = () =>
    run(async () => {
      const problem =
        avatarNameProblem(newName) ??
        (newFile === null
          ? 'Elegí la imagen del avatar.'
          : mediaRejection(newFile))
      if (problem !== null || newFile === null)
        return { ok: false, text: problem ?? 'Elegí la imagen del avatar.' }

      const result = await api.add(newName, newFile, nextAvatarOrder(avatars))
      if (!result.ok) return { ok: false, text: result.because }
      setAvatars((current) => sortedAvatars([...current, result.data]))
      setNewName('')
      setNewFile(null)
      setPickerKey((key) => key + 1)
      return { ok: true, text: `Agregamos «${result.data.name}».` }
    })

  const rename = (avatar: AvatarRecord, name: string) =>
    run(async () => {
      const problem = avatarNameProblem(name)
      if (problem !== null) return { ok: false, text: problem }
      const result = await api.rename(avatar.id, name)
      if (!result.ok) return { ok: false, text: result.because }
      const saved = name.trim()
      setAvatars((current) =>
        current.map((row) =>
          row.id === avatar.id ? { ...row, name: saved } : row,
        ),
      )
      setNames((current) => {
        const next = { ...current }
        delete next[avatar.id]
        return next
      })
      return { ok: true, text: `Guardamos el nombre «${saved}».` }
    })

  const move = (avatar: AvatarRecord, delta: -1 | 1) =>
    run(async () => {
      const moved = movedAvatar(avatars, avatar.id, delta)
      if (moved === null) return { ok: true, text: 'Ya estaba en ese lugar.' }
      const result = await api.saveOrder(moved.writes)
      if (!result.ok)
        return {
          ok: false,
          text: `No pudimos guardar el orden: ${result.because} Recargá la pantalla para ver el orden guardado.`,
        }
      setAvatars(moved.avatars)
      return { ok: true, text: 'Guardamos el orden.' }
    })

  const toggle = (avatar: AvatarRecord) =>
    run(async () => {
      const result = await api.setActive(avatar.id, !avatar.active)
      if (!result.ok) return { ok: false, text: result.because }
      setAvatars((current) =>
        current.map((row) =>
          row.id === avatar.id ? { ...row, active: !avatar.active } : row,
        ),
      )
      return {
        ok: true,
        text: avatar.active
          ? `«${avatar.name}» ya no se ofrece.`
          : `«${avatar.name}» se ofrece otra vez.`,
      }
    })

  const remove = (avatar: AvatarRecord) =>
    run(async () => {
      setConfirming(null)
      const result = await api.remove(avatar)
      if (!result.ok) return { ok: false, text: result.because }
      setAvatars((current) => current.filter((row) => row.id !== avatar.id))
      return {
        ok: true,
        text: result.data.fileLeft
          ? `Borramos «${avatar.name}», pero su imagen quedó en el depósito.`
          : `Borramos «${avatar.name}».`,
      }
    })

  return (
    <section className="editor avatar-panel">
      <header className="editor__header">
        <h1 className="editor__title">Avatares</h1>
        <p className="editor__count">
          {avatars.length === 0
            ? 'Todavía no hay avatares. Mientras tanto, los jugadores solo pueden subir su foto o quedarse con sus iniciales.'
            : `${avatars.length === 1 ? 'Un avatar' : `${avatars.length} avatares`}; ${offered} en Mi cuenta.`}
        </p>
        <Link className="admin__help" to="/admin/manual#avatares">
          ¿Cómo funciona? Cómo se eligen los avatares
        </Link>
      </header>

      <form
        className="editor__form"
        onSubmit={(event) => {
          event.preventDefault()
          void add()
        }}
      >
        <fieldset className="editor__block" disabled={busy}>
          <legend className="editor__block-title">Agregar un avatar</legend>
          <p className="editor__field">
            <label htmlFor="avatar-new-name">Nombre</label>
            <input
              id="avatar-new-name"
              maxLength={60}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="Guantes de arquero"
              type="text"
              value={newName}
            />
          </p>
          {newNameProblem && <p className="editor__hint">{newNameProblem}</p>}
          <p className="editor__field">
            <label htmlFor="avatar-new-image">Imagen</label>
            <input
              accept={ACCEPTED_MEDIA_TYPES.join(',')}
              id="avatar-new-image"
              key={pickerKey}
              onChange={(event) => setNewFile(event.target.files?.[0] ?? null)}
              type="file"
            />
          </p>
          <button className="editor__add" type="submit">
            Agregar avatar
          </button>
          <p className="editor__hint">
            Conviene que la imagen sea cuadrada y con el dibujo centrado: se
            muestra entera dentro de un círculo. JPG, PNG, WEBP o AVIF; el panel
            la reduce antes de subirla.
          </p>
        </fieldset>
      </form>

      {busy && (
        <p className="editor__waiting" aria-live="polite">
          Guardando…
        </p>
      )}
      {outcome !== null &&
        (outcome.ok ? (
          <p className="editor__saved" role="status">
            {outcome.text}
          </p>
        ) : (
          <div className="editor__refused" role="alert">
            <p>{outcome.text}</p>
          </div>
        ))}

      <ul className="editor__rows avatar-panel__rows">
        {avatars.map((avatar, index) => {
          const url = api.imageUrl(avatar.imagePath)
          const draftName = names[avatar.id] ?? avatar.name
          const renamed = draftName.trim() !== avatar.name
          return (
            <li className="editor__row avatar-panel__row" key={avatar.id}>
              <div className="editor__row-head">
                <h2 className="editor__row-title">{avatar.name}</h2>
                {!avatar.active && (
                  <span className="editor__chip">No se ofrece</span>
                )}
              </div>
              <div className="editor__media">
                {url === null ? (
                  <p className="editor__gap">{avatar.imagePath}</p>
                ) : (
                  <img
                    alt={`Avatar ${avatar.name}`}
                    className="avatar-panel__image"
                    src={url}
                  />
                )}
              </div>
              <p className="editor__field">
                <label htmlFor={`avatar-name-${avatar.id}`}>Nombre</label>
                <input
                  disabled={busy}
                  id={`avatar-name-${avatar.id}`}
                  maxLength={60}
                  onChange={(event) =>
                    setNames((current) => ({
                      ...current,
                      [avatar.id]: event.target.value,
                    }))
                  }
                  type="text"
                  value={draftName}
                />
              </p>
              <div className="editor__row-actions">
                {renamed && (
                  <button
                    className="editor__add"
                    disabled={busy}
                    onClick={() => void rename(avatar, draftName)}
                    type="button"
                  >
                    Guardar nombre
                  </button>
                )}
                <button
                  aria-label={`Subir ${avatar.name} en el orden`}
                  className="editor__move"
                  disabled={busy || index === 0}
                  onClick={() => void move(avatar, -1)}
                  type="button"
                >
                  Subir
                </button>
                <button
                  aria-label={`Bajar ${avatar.name} en el orden`}
                  className="editor__move"
                  disabled={busy || index === avatars.length - 1}
                  onClick={() => void move(avatar, 1)}
                  type="button"
                >
                  Bajar
                </button>
                <button
                  className="editor__retire"
                  disabled={busy}
                  onClick={() => void toggle(avatar)}
                  type="button"
                >
                  {avatar.active ? 'Dejar de ofrecer' : 'Volver a ofrecer'}
                </button>
                {confirming === avatar.id ? (
                  <>
                    <button
                      className="editor__remove"
                      disabled={busy}
                      onClick={() => void remove(avatar)}
                      type="button"
                    >
                      Sí, borrar {avatar.name}
                    </button>
                    <button
                      className="editor__move"
                      disabled={busy}
                      onClick={() => setConfirming(null)}
                      type="button"
                    >
                      No borrar
                    </button>
                  </>
                ) : (
                  <button
                    className="editor__remove"
                    disabled={busy}
                    onClick={() => setConfirming(avatar.id)}
                    type="button"
                  >
                    Borrar
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <p className="editor__hint">
        Dejar de ofrecer un avatar lo saca de la lista que ven los jugadores, y
        quien ya lo tenía pasa a ver sus iniciales hasta que elija otro o lo
        vuelvas a ofrecer. Borrar solo se puede con un avatar que nadie eligió.
      </p>
    </section>
  )
}
