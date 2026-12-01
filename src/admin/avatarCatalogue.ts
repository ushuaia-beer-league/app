/**
 * The avatar catalogue as the panel edits it: pure rules, no database.
 *
 * What is enforced lives in `20261201000000_player_avatars.sql`: a name of 1 to
 * 60 characters, writes for communications and the general administrator only,
 * and no deleting an avatar some account chose. This file says the same things
 * before anything is sent.
 */

export interface AvatarRecord {
  id: string
  name: string
  /** The object path inside the `media` bucket. */
  imagePath: string
  displayOrder: number
  active: boolean
}

export interface AvatarOrderWrite {
  id: string
  displayOrder: number
}

/** The `avatars_name_present` check. */
export const AVATAR_NAME_MAX = 60

/**
 * The longest side a catalogue image keeps. It is drawn at most a few
 * centimetres wide, so this is plenty for a sharp picture on any screen.
 */
export const AVATAR_IMAGE_MAX_SIDE = 512

export function avatarNameProblem(name: string): string | null {
  const trimmed = name.trim()
  if (trimmed.length === 0)
    return 'Poné un nombre: es lo que lee quien elige el avatar.'
  if ([...trimmed].length > AVATAR_NAME_MAX)
    return `El nombre puede tener hasta ${AVATAR_NAME_MAX} caracteres.`
  return null
}

/** In the order players see them; ties, which the column allows, by name. */
export function sortedAvatars(
  avatars: readonly AvatarRecord[],
): AvatarRecord[] {
  return [...avatars].sort(
    (a, b) =>
      a.displayOrder - b.displayOrder ||
      a.name.localeCompare(b.name, 'es') ||
      a.id.localeCompare(b.id),
  )
}

/** Where a new avatar goes: after every other one. */
export function nextAvatarOrder(avatars: readonly AvatarRecord[]): number {
  return avatars.reduce(
    (last, avatar) => Math.max(last, avatar.displayOrder + 1),
    0,
  )
}

/**
 * One avatar moved a place up (-1) or down (+1). The whole list is renumbered
 * from zero, because orders that tie cannot be swapped, and only the rows whose
 * number changed are written. Null when there is nowhere to move.
 */
export function movedAvatar(
  avatars: readonly AvatarRecord[],
  id: string,
  delta: -1 | 1,
): { avatars: AvatarRecord[]; writes: AvatarOrderWrite[] } | null {
  const ordered = sortedAvatars(avatars)
  const from = ordered.findIndex((avatar) => avatar.id === id)
  const to = from + delta
  if (from === -1 || to < 0 || to >= ordered.length) return null

  const moved = ordered.filter((avatar) => avatar.id !== id)
  moved.splice(to, 0, ...ordered.slice(from, from + 1))

  const writes: AvatarOrderWrite[] = []
  const renumbered = moved.map((avatar, index) => {
    if (avatar.displayOrder === index) return avatar
    writes.push({ id: avatar.id, displayOrder: index })
    return { ...avatar, displayOrder: index }
  })
  return { avatars: renumbered, writes }
}
