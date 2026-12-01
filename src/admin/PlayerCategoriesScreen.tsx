import { useState } from 'react'
import { Link } from 'react-router-dom'
import { membershipCsv } from '../player/membershipExport'
import { SPORT_LEVELS } from '../player/sportLevels'
import { usePlayerResource } from '../player/usePlayerResource'
import {
  listPlayerSegments,
  savePlayerCategory,
  type PlayerSegment,
} from './playerCategoryQueries'
import {
  UNCATEGORIZED,
  UNKNOWN_LEVEL,
  categoriesInUse,
  filterPlayerSegments,
  parseCategory,
  sportLevelLabel,
  type SegmentFilters,
} from './playerSegments'
import '../player/player-account.css'

const NO_FILTERS: SegmentFilters = { name: '', level: '', category: '' }

/**
 * Levels and categories, for organizers only. The level is what the player
 * declared when registering; the category is the organizers' own number and
 * attaches to the league's player record, so an account without one cannot
 * carry it. No private registration detail is loaded here.
 */
export function PlayerCategoriesScreen() {
  const { data, loading, failed, reload } =
    usePlayerResource(listPlayerSegments)
  const [filters, setFilters] = useState(NO_FILTERS)
  const [editing, setEditing] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const players = data ?? []
  const visible = filterPlayerSegments(players, filters)
  const categories = categoriesInUse(players)
  const set = (change: Partial<SegmentFilters>) =>
    setFilters((current) => ({ ...current, ...change }))

  return (
    <div className="player-dashboard">
      <h1>Categorías y niveles</h1>
      <Link className="admin__help" to="/admin/manual#categorias">
        ¿Cómo funciona?
      </Link>
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">Cargando jugadores…</p>}
      {failed && (
        <div className="player-card">
          <p role="alert">No pudimos cargar las categorías.</p>
          <button className="player-action" type="button" onClick={reload}>
            Reintentar
          </button>
        </div>
      )}
      {data && (
        <section className="player-card">
          <div className="player-filters">
            <label>
              Buscar por nombre
              <input
                type="search"
                value={filters.name}
                onChange={(event) => set({ name: event.target.value })}
              />
            </label>
            <label>
              Nivel
              <select
                value={filters.level}
                onChange={(event) => set({ level: event.target.value })}
              >
                <option value="">Todos los niveles</option>
                {SPORT_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {level.label}
                  </option>
                ))}
                <option value={UNKNOWN_LEVEL}>Sin nivel</option>
              </select>
            </label>
            <label>
              Categoría
              <select
                value={filters.category}
                onChange={(event) => set({ category: event.target.value })}
              >
                <option value="">Todas las categorías</option>
                {categories.map((category) => (
                  <option key={category} value={String(category)}>
                    Categoría {category}
                  </option>
                ))}
                <option value={UNCATEGORIZED}>Sin categoría</option>
              </select>
            </label>
          </div>
          <div className="player-actions">
            <p aria-live="polite">
              {visible.length} de {players.length} jugadores
            </p>
            <button
              type="button"
              className="player-action player-action--quiet"
              disabled={visible.length === 0}
              onClick={() => downloadSegments(visible)}
            >
              Exportar CSV
            </button>
          </div>
          {visible.length === 0 && <p>No hay jugadores para mostrar.</p>}
          <ul className="player-list player-match-list">
            {visible.map((player) => (
              <li key={player.record_key}>
                <h2>{player.full_name}</h2>
                <p>
                  {sportLevelLabel(player.sport_level)} ·{' '}
                  {player.category === null
                    ? 'Sin categoría'
                    : `Categoría ${player.category}`}
                </p>
                {player.player_id === null ? (
                  <p className="player-muted">
                    Cuenta registrada sin ficha: vinculala para asignarle
                    categoría.
                  </p>
                ) : editing === player.record_key ? (
                  <CategoryEditor
                    player={player}
                    playerId={player.player_id}
                    onCancel={() => setEditing(null)}
                    onSaved={(category) => {
                      setEditing(null)
                      setNotice(
                        category === null
                          ? `${player.full_name} quedó sin categoría.`
                          : `${player.full_name} quedó en la categoría ${category}.`,
                      )
                      reload()
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="player-action player-action--quiet"
                    onClick={() => {
                      setNotice(null)
                      setEditing(player.record_key)
                    }}
                  >
                    Editar categoría
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function CategoryEditor({
  player,
  playerId,
  onCancel,
  onSaved,
}: {
  player: PlayerSegment
  playerId: string
  onCancel: () => void
  onSaved: (category: number | null) => void
}) {
  const [text, setText] = useState(player.category?.toString() ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(category: number | null) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await savePlayerCategory(playerId, category)
      onSaved(category)
    } catch {
      setError('No pudimos guardar la categoría.')
      setBusy(false)
    }
  }

  return (
    <form
      className="player-filters"
      onSubmit={(event) => {
        event.preventDefault()
        const parsed = parseCategory(text)
        if (!parsed.ok) {
          setError('La categoría tiene que ser un número entero mayor que 0.')
          return
        }
        void save(parsed.category)
      }}
    >
      <label>
        Categoría de {player.full_name}
        <input
          inputMode="numeric"
          value={text}
          disabled={busy}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <button className="player-action" type="submit" disabled={busy}>
        Guardar
      </button>
      {player.category !== null && (
        <button
          className="player-action player-action--quiet"
          type="button"
          disabled={busy}
          onClick={() => void save(null)}
        >
          Quitar categoría
        </button>
      )}
      <button
        className="player-action player-action--quiet"
        type="button"
        disabled={busy}
        onClick={onCancel}
      >
        Cancelar
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

function downloadSegments(players: readonly PlayerSegment[]) {
  const rows = players.map((player) => [
    player.full_name,
    player.sport_level === null ? '' : sportLevelLabel(player.sport_level),
    player.category,
    player.player_id === null ? 'No' : 'Sí',
  ])
  const url = URL.createObjectURL(
    new Blob(
      [membershipCsv([['Nombre', 'Nivel', 'Categoría', 'Ficha'], ...rows])],
      { type: 'text/csv;charset=utf-8' },
    ),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'categorias-beerleague.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
