import { playerClient, resultData } from './playerAccounts'

export async function hasPlayerRegistration(userId: string) {
  const client = await playerClient()
  return resultData(
    await client.rpc('has_player_registration', { p_user_id: userId }),
  )
}

export async function loadMemberDirectory() {
  const client = await playerClient()
  const directory = []
  const size = 500
  for (let offset = 0; ; offset += size) {
    const page =
      resultData(
        await client
          .rpc('export_member_directory')
          .order('full_name')
          .order('entry_key')
          .range(offset, offset + size - 1),
      ) ?? []
    directory.push(...page)
    if (page.length < size) return directory
  }
}

export async function loadMembershipEditor(
  statementId: string | null,
  playerId: string | null,
) {
  const client = await playerClient()
  const data = resultData(
    await client
      .rpc('membership_editor', {
        ...(statementId ? { p_statement_id: statementId } : {}),
        ...(playerId ? { p_player_id: playerId } : {}),
      })
      .single(),
  )
  if (!data) throw new Error('Missing membership details')
  return data
}

export async function saveLeagueMembership(
  playerId: string,
  active: boolean,
  fee: number | null,
) {
  const client = await playerClient()
  resultData(
    await client.rpc('save_league_membership', {
      p_player_id: playerId,
      p_active: active,
      ...(fee !== null ? { p_fee_cents: fee } : {}),
    }),
  )
}

export async function saveMembershipPaymentDetails(
  statementId: string,
  methods: (string | null)[],
  dates: (string | null)[],
  dueOn: string,
) {
  const client = await playerClient()
  resultData(
    await client.rpc('save_membership_payment_details', {
      p_statement_id: statementId,
      p_payment_methods: methods.map((value) => value ?? ''),
      p_payment_dates: dates,
      ...(dueOn ? { p_due_on: dueOn } : {}),
    }),
  )
}
