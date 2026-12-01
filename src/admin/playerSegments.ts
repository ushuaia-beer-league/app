import { findPlayerNames } from '../player/playerNames'
import { SPORT_LEVELS } from '../player/sportLevels'

export interface SegmentFilters {
  name: string
  /** A level value, `unknown`, or empty for every level. */
  level: string
  /** A category number, `uncategorized`, or empty for every category. */
  category: string
}

export const UNKNOWN_LEVEL = 'unknown'
export const UNCATEGORIZED = 'uncategorized'
const MAX_CATEGORY = 2_147_483_647

export function filterPlayerSegments<
  T extends {
    full_name: string
    sport_level: string | null
    category: number | null
  },
>(players: readonly T[], filters: SegmentFilters): readonly T[] {
  const matchingNames = filters.name.trim()
    ? findPlayerNames(players, filters.name)
    : players
  return matchingNames.filter((player) => {
    const level = player.sport_level ?? UNKNOWN_LEVEL
    const category =
      player.category === null ? UNCATEGORIZED : String(player.category)
    return (
      (!filters.level || filters.level === level) &&
      (!filters.category || filters.category === category)
    )
  })
}

export function sportLevelLabel(level: string | null): string {
  return (
    SPORT_LEVELS.find((option) => option.value === level)?.label ?? 'Sin nivel'
  )
}

/** The distinct categories in use, ascending. */
export function categoriesInUse(
  players: readonly { category: number | null }[],
): number[] {
  return [...new Set(players.flatMap((player) => player.category ?? []))].sort(
    (a, b) => a - b,
  )
}

/**
 * Reads what an organizer typed: a positive whole number, or nothing to clear.
 * Anything else is refused here before the database has to refuse it.
 */
export function parseCategory(
  text: string,
): { ok: true; category: number | null } | { ok: false } {
  const value = text.trim()
  if (value === '') return { ok: true, category: null }
  if (!/^\d+$/.test(value)) return { ok: false }
  const category = Number(value)
  return category > 0 && category <= MAX_CATEGORY
    ? { ok: true, category }
    : { ok: false }
}
