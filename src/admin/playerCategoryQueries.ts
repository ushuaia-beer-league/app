import { playerClient, resultData } from '../player/playerAccounts'

export interface PlayerSegment {
  record_key: string
  player_id: string | null
  full_name: string
  sport_level: string | null
  category: number | null
}

export async function listPlayerSegments(): Promise<PlayerSegment[]> {
  const client = await playerClient()
  const players: PlayerSegment[] = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const page =
      resultData(
        await client
          .rpc('list_player_segments')
          .order('full_name')
          .order('record_key')
          .range(offset, offset + pageSize - 1),
      ) ?? []
    players.push(...page)
    if (page.length < pageSize) return players
  }
}

export async function savePlayerCategory(
  playerId: string,
  category: number | null,
) {
  const client = await playerClient()
  resultData(
    await client.rpc('save_player_category', {
      p_player_id: playerId,
      ...(category !== null ? { p_category: category } : {}),
    }),
  )
}
