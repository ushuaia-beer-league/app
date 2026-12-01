import { useEffect, useState } from 'react'
import { SEED_2026 } from '../data/seed-2026'
import {
  loadSeasonsAndCompetitions,
  type Result,
  type SeasonsAndCompetitions,
} from './adminQueries'
import { sortedSeasons, type SeasonRecord } from './seasonsDraft'

const SEASON_KEY = 'ubl.admin.season'

/** Storage is wrapped: reaching it throws outright in a private window in Safari. */
function readStored(): number | null {
  try {
    const stored = Number(window.localStorage.getItem(SEASON_KEY))
    return Number.isInteger(stored) && stored > 0 ? stored : null
  } catch {
    return null
  }
}

function store(year: number): void {
  try {
    window.localStorage.setItem(SEASON_KEY, String(year))
  } catch {
    // Only a convenience: the panel falls back to the current season next time.
  }
}

/**
 * The year the panel works on.
 *
 * The one this viewer chose, while it still exists; otherwise the season the
 * database marks as en curso; otherwise the seed's year, which is also the
 * answer when there is no list at all. The seed only answers when the database
 * cannot.
 */
export function resolveSeasonYear(
  seasons: readonly SeasonRecord[] | null,
  chosen: number | null,
): number {
  if (seasons === null) return SEED_2026.season
  if (chosen !== null && seasons.some((season) => season.year === chosen))
    return chosen
  return (
    seasons.find((season) => season.status === 'active')?.year ??
    SEED_2026.season
  )
}

export interface AdminSeason {
  year: number
  /** Most recent first; null while loading or when the database failed. */
  seasons: readonly SeasonRecord[] | null
  /** Why the list could not be read, or null. */
  because: string | null
  choose: (year: number) => void
}

export function useAdminSeason(
  load: () => Promise<
    Result<SeasonsAndCompetitions>
  > = loadSeasonsAndCompetitions,
): AdminSeason {
  const [chosen, setChosen] = useState<number | null>(readStored)
  const [seasons, setSeasons] = useState<readonly SeasonRecord[] | null>(null)
  const [because, setBecause] = useState<string | null>(null)

  useEffect(() => {
    let current = true

    void load().then((result) => {
      if (!current) return
      if (result.ok) setSeasons(sortedSeasons(result.data.seasons))
      else setBecause(result.because)
    })

    return () => {
      current = false
    }
  }, [load])

  // While the list is on its way, the stored choice is trusted, so the usual
  // visit does not load the screens twice; a failure leaves the seed's year.
  const year =
    seasons === null && because === null
      ? (chosen ?? SEED_2026.season)
      : resolveSeasonYear(seasons, chosen)

  return {
    year,
    seasons,
    because,
    choose: (next) => {
      setChosen(next)
      store(next)
    },
  }
}
