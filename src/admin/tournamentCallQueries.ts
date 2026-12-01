/**
 * What the calls screen reads and writes.
 *
 * Like every panel query, this goes through the visitor's publishable key and
 * row level security decides: only the general administrator's writes land.
 * An UPDATE that a policy filters out is not an error in Postgres, it is zero
 * rows, so every update asks for the row back and treats "nothing came back"
 * as the refusal it is.
 */

import { ADMIN_TOURNAMENT_CALLS_SELECT } from '../data/queries'
import { getSupabaseClient } from '../data/supabase-client'
import {
  isTournamentCallStatus,
  isTournamentVenue,
  type TournamentCallStatus,
} from '../utils/tournament-phase'
import type { Result } from './adminQueries'
import type {
  TournamentCallRecord,
  TournamentCallRow,
} from './tournamentCallsDraft'
import { structureFromRow } from './tournamentStructureDraft'

const NO_CONNECTION =
  'Esta versión del sitio se publicó sin la conexión a la base.'

export const NOT_ALLOWED =
  'La base solo acepta este cambio de la administración general.'

/** The database's answer, in words the operator can act on. */
function reasonFor(error: { code?: string; message: string }): string {
  if (error.code === '42501') return NOT_ALLOWED
  if (error.code === '23514')
    return 'La base rechazó un dato: revisá el nombre, el lugar, las fechas, los números y los montos.'
  if (error.code === '23503')
    return 'La competencia o la temporada elegida no existe en la base.'
  return error.message
}

export async function loadTournamentCalls(): Promise<
  Result<TournamentCallRecord[]>
> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('tournament_calls')
    .select(ADMIN_TOURNAMENT_CALLS_SELECT)
    .order('created_at', { ascending: false })

  if (error) return { ok: false, because: reasonFor(error) }

  return {
    ok: true,
    data: (data ?? []).flatMap((row) =>
      isTournamentCallStatus(row.status)
        ? [
            {
              id: row.id,
              name: row.name,
              competitionKey:
                row.competition_key === 'beer' || row.competition_key === 'wubl'
                  ? row.competition_key
                  : null,
              seasonId: row.season_id,
              startsOn: row.starts_on,
              venue: isTournamentVenue(row.venue) ? row.venue : null,
              venueNote: row.venue_note,
              status: row.status,
              registrationClosesOn: row.registration_closes_on,
              createdAt: row.created_at,
              ...structureFromRow(row),
            },
          ]
        : [],
    ),
  }
}

/** A new call (always a draft: the table's default) or an edit of one. */
export async function saveTournamentCall(
  id: string | null,
  row: TournamentCallRow,
): Promise<Result<null>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  if (id === null) {
    const { error } = await client.from('tournament_calls').insert(row)
    return error
      ? { ok: false, because: reasonFor(error) }
      : { ok: true, data: null }
  }

  const { data, error } = await client
    .from('tournament_calls')
    .update(row)
    .eq('id', id)
    .select('id')

  if (error) return { ok: false, because: reasonFor(error) }
  if (!data || data.length === 0) return { ok: false, because: NOT_ALLOWED }
  return { ok: true, data: null }
}

export async function setTournamentCallStatus(
  id: string,
  status: TournamentCallStatus,
): Promise<Result<null>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('tournament_calls')
    .update({ status })
    .eq('id', id)
    .select('id')

  if (error) return { ok: false, because: reasonFor(error) }
  if (!data || data.length === 0) return { ok: false, because: NOT_ALLOWED }
  return { ok: true, data: null }
}
