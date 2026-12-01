/**
 * What the templates screen reads and writes, and the launch of a call.
 *
 * Templates are the general administrator's alone: any other role reads an
 * empty list. Launching goes through `launch_tournament_call`, which copies
 * the template and its rules into a new draft call in one transaction, so a
 * call never exists with half its quotas.
 */

import { TOURNAMENT_TEMPLATES_SELECT } from '../data/queries'
import { getSupabaseClient } from '../data/supabase-client'
import { NO_CONNECTION, type Result } from './adminQueries'
import { NOT_ALLOWED } from './tournamentCallQueries'
import { structureFromRow } from './tournamentStructureDraft'
import type {
  TournamentTemplateRecord,
  TournamentTemplateRow,
} from './tournamentTemplatesDraft'

function reasonFor(error: { code?: string; message: string }): string {
  if (error.code === '42501') return NOT_ALLOWED
  if (error.code === 'P0002') return 'La plantilla ya no existe en la base.'
  if (error.code === '23514')
    return 'La base rechazó un dato: revisá el nombre, los números y los montos.'
  if (error.code === '23503')
    return 'La competencia elegida no existe en la base.'
  return error.message
}

export async function loadTournamentTemplates(): Promise<
  Result<TournamentTemplateRecord[]>
> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('tournament_templates')
    .select(TOURNAMENT_TEMPLATES_SELECT)
    .order('name')

  if (error) return { ok: false, because: reasonFor(error) }

  return {
    ok: true,
    data: (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      competitionKey:
        row.competition_key === 'beer' || row.competition_key === 'wubl'
          ? row.competition_key
          : null,
      createdAt: row.created_at,
      ...structureFromRow(row),
    })),
  }
}

export async function saveTournamentTemplate(
  id: string | null,
  row: TournamentTemplateRow,
): Promise<Result<null>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  if (id === null) {
    const { error } = await client.from('tournament_templates').insert(row)
    return error
      ? { ok: false, because: reasonFor(error) }
      : { ok: true, data: null }
  }

  const { data, error } = await client
    .from('tournament_templates')
    .update(row)
    .eq('id', id)
    .select('id')

  if (error) return { ok: false, because: reasonFor(error) }
  if (!data || data.length === 0) return { ok: false, because: NOT_ALLOWED }
  return { ok: true, data: null }
}

/** A template and its own rules. The calls launched from it keep theirs. */
export async function removeTournamentTemplate(
  id: string,
): Promise<Result<null>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('tournament_templates')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) return { ok: false, because: reasonFor(error) }
  if (!data || data.length === 0) return { ok: false, because: NOT_ALLOWED }
  return { ok: true, data: null }
}

/** A new draft call copied from the template. Answers the call's id. */
export async function launchTournamentCall(
  templateId: string,
): Promise<Result<string>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client.rpc('launch_tournament_call', {
    p_template_id: templateId,
  })

  if (error) return { ok: false, because: reasonFor(error) }
  if (typeof data !== 'string')
    return { ok: false, because: 'La base no devolvió la convocatoria nueva.' }
  return { ok: true, data }
}
