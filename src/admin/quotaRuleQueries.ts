/**
 * What the quota editors read and write.
 *
 * Through the visitor's publishable key, like every panel query: row level
 * security decides. The general administrator reads and writes every rule;
 * sporting management reads the rules of published calls and writes none; any
 * other role reads nothing, which is an empty list rather than an error. A
 * write that a policy filters out is zero rows, so every change asks for the
 * row back and treats "nothing came back" as the refusal it is.
 */

import { TOURNAMENT_QUOTA_RULES_SELECT } from '../data/queries'
import { getSupabaseClient } from '../data/supabase-client'
import { isQuotaDimension } from '../utils/call-quotas'
import { NO_CONNECTION, type Result } from './adminQueries'
import type {
  QuotaOwner,
  QuotaRuleRecord,
  QuotaRuleRow,
} from './quotaRulesDraft'
import { NOT_ALLOWED } from './tournamentCallQueries'

function reasonFor(error: { code?: string; message: string }): string {
  if (error.code === '42501') return NOT_ALLOWED
  if (error.code === '23505')
    return 'Ya hay un cupo para esa categoría o posición.'
  if (error.code === '23514')
    return 'La base rechazó el cupo: revisá la categoría o la posición, el mínimo y el máximo.'
  if (error.code === '23503')
    return 'La convocatoria o la plantilla ya no existe en la base.'
  return error.message
}

/** Every rule the signed-in role may read, of calls and templates alike. */
export async function loadQuotaRules(): Promise<Result<QuotaRuleRecord[]>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('tournament_quota_rules')
    .select(TOURNAMENT_QUOTA_RULES_SELECT)
    .order('sort_order')

  if (error) return { ok: false, because: reasonFor(error) }

  return {
    ok: true,
    data: (data ?? []).flatMap((row) =>
      isQuotaDimension(row.dimension)
        ? [
            {
              id: row.id,
              callId: row.call_id,
              templateId: row.template_id,
              dimension: row.dimension,
              matchValue: row.match_value,
              minCount: row.min_count,
              maxCount: row.max_count,
              sortOrder: row.sort_order,
            },
          ]
        : [],
    ),
  }
}

/**
 * A new rule for its owner, placed after the ones it already has, or an edit
 * of one. An edit never moves a rule to another owner.
 */
export async function saveQuotaRule(
  owner: QuotaOwner,
  id: string | null,
  row: QuotaRuleRow,
  sortOrder: number,
): Promise<Result<null>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  if (id === null) {
    const { error } = await client.from('tournament_quota_rules').insert({
      ...row,
      sort_order: sortOrder,
      ...(owner.kind === 'call'
        ? { call_id: owner.id }
        : { template_id: owner.id }),
    })
    return error
      ? { ok: false, because: reasonFor(error) }
      : { ok: true, data: null }
  }

  const { data, error } = await client
    .from('tournament_quota_rules')
    .update(row)
    .eq('id', id)
    .select('id')

  if (error) return { ok: false, because: reasonFor(error) }
  if (!data || data.length === 0) return { ok: false, because: NOT_ALLOWED }
  return { ok: true, data: null }
}

export async function removeQuotaRule(id: string): Promise<Result<null>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('tournament_quota_rules')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) return { ok: false, because: reasonFor(error) }
  if (!data || data.length === 0) return { ok: false, because: NOT_ALLOWED }
  return { ok: true, data: null }
}
