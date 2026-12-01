export const SPORT_LEVELS = [
  { value: 'principiante', label: 'Principiante' },
  { value: 'intermedio', label: 'Intermedio' },
  { value: 'avanzado', label: 'Avanzado' },
] as const

/** The playing positions a player may tick when registering, in display order. */
export const SPORT_POSITIONS = [
  { value: 'arquero', label: 'Arquero' },
  { value: 'defensa', label: 'Defensa' },
  { value: 'ala', label: 'Ala' },
  { value: 'center', label: 'Center' },
] as const

/** The league allows a player to declare one or two positions. */
export const MAX_SPORT_POSITIONS = 2

/** Stores the ticked positions once each, in display order: `defensa,center`. */
export function joinSportPositions(values: readonly string[]): string {
  return SPORT_POSITIONS.filter((position) => values.includes(position.value))
    .map((position) => position.value)
    .join(',')
}

/** `defensa,center` → `Defensa / Center`; an older free-text answer is kept as typed. */
export function sportPositionLabels(stored: string | null): string {
  if (!stored) return ''
  const parts = stored.split(',')
  const labels = parts.map(
    (part) =>
      SPORT_POSITIONS.find((position) => position.value === part)?.label,
  )
  return labels.every(Boolean) ? labels.join(' / ') : stored
}
