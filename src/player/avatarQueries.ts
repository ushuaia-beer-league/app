import { MEDIA_BUCKET } from '../admin/mediaFiles'
import type { LeagueClient } from '../data/supabase-client'
import { AVATAR_PHOTO_BUCKET, avatarPhotoPath } from './avatars'
import { playerClient, resultData } from './playerAccounts'

/** Long enough for a visit, short enough that a copied link soon stops working. */
const SIGNED_URL_SECONDS = 60 * 60

const ACCOUNT_AVATAR_SELECT =
  'user_id, avatar_id, photo_path, avatar:avatars!account_avatars_avatar_id_fkey (id, name, image_path, active)' as const

export interface CatalogueAvatar {
  id: string
  name: string
  url: string
}

/** What a badge draws. Null means initials. */
export type AccountAvatar =
  | { kind: 'catalogue'; id: string; name: string; url: string }
  | { kind: 'photo'; url: string }
  | null

function publicImage(client: LeagueClient, path: string): string {
  return client.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl
}

/** The active catalogue, in the league's order. */
export async function loadAvatarCatalogue(): Promise<CatalogueAvatar[]> {
  const client = await playerClient()
  const rows =
    resultData(
      await client
        .from('avatars')
        .select('id, name, image_path')
        .eq('active', true)
        .order('display_order')
        .order('name')
        .order('id'),
    ) ?? []
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    url: publicImage(client, row.image_path),
  }))
}

type AccountAvatarRow = {
  user_id: string
  avatar_id: string | null
  photo_path: string | null
  avatar: {
    id: string
    name: string
    image_path: string
    active: boolean
  } | null
}

/**
 * Turns choices into badges. A catalogue avatar the league has since
 * deactivated comes back as initials, for everybody: players cannot read it
 * any more, and the panel's own readers are told the same thing they are. A
 * photo gets a signed URL, all of them in one request.
 */
async function avatarsOf(
  client: LeagueClient,
  rows: readonly AccountAvatarRow[],
): Promise<Map<string, AccountAvatar>> {
  const paths = rows.flatMap((row) => (row.photo_path ? [row.photo_path] : []))
  const signed = new Map<string, string>()
  if (paths.length > 0) {
    const { data, error } = await client.storage
      .from(AVATAR_PHOTO_BUCKET)
      .createSignedUrls(paths, SIGNED_URL_SECONDS)
    if (error) throw error
    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl && !entry.error)
        signed.set(entry.path, entry.signedUrl)
    }
  }
  return new Map(
    rows.map((row): [string, AccountAvatar] => {
      if (row.photo_path) {
        const url = signed.get(row.photo_path)
        return [row.user_id, url ? { kind: 'photo', url } : null]
      }
      return [
        row.user_id,
        row.avatar?.active
          ? {
              kind: 'catalogue',
              id: row.avatar.id,
              name: row.avatar.name,
              url: publicImage(client, row.avatar.image_path),
            }
          : null,
      ]
    }),
  )
}

export async function loadMyAvatar(userId: string): Promise<AccountAvatar> {
  const client = await playerClient()
  const row = resultData(
    await client
      .from('account_avatars')
      .select(ACCOUNT_AVATAR_SELECT)
      .eq('user_id', userId)
      .maybeSingle(),
  )
  if (!row) return null
  return (await avatarsOf(client, [row])).get(userId) ?? null
}

/**
 * Every account's avatar the caller may read, keyed by account. Row level
 * security decides who that is: sporting management and the general
 * administrator read them all.
 */
export async function loadAccountAvatars(): Promise<
  Map<string, AccountAvatar>
> {
  const client = await playerClient()
  const rows =
    resultData(
      await client.from('account_avatars').select(ACCOUNT_AVATAR_SELECT),
    ) ?? []
  return avatarsOf(client, rows)
}

export async function chooseCatalogueAvatar(avatarId: string) {
  const client = await playerClient()
  resultData(await client.rpc('set_my_avatar', { p_avatar_id: avatarId }))
}

/**
 * Replaces the account's photo in the bucket. The previous choice is untouched
 * until `chooseOwnPhoto` succeeds, so a failed upload changes nothing visible.
 */
export async function uploadAvatarPhoto(userId: string, photo: Blob) {
  const client = await playerClient()
  const { error } = await client.storage
    .from(AVATAR_PHOTO_BUCKET)
    .upload(avatarPhotoPath(userId), photo, {
      contentType: 'image/jpeg',
      upsert: true,
      cacheControl: '0',
    })
  if (error) throw error
}

export async function chooseOwnPhoto() {
  const client = await playerClient()
  resultData(await client.rpc('set_my_avatar', { p_photo: true }))
}

export async function clearAvatar() {
  const client = await playerClient()
  resultData(await client.rpc('set_my_avatar', {}))
}

/** Deletes the stored photo. Deleting one that is not there is not an error. */
export async function deleteAvatarPhoto(userId: string) {
  const client = await playerClient()
  const { error } = await client.storage
    .from(AVATAR_PHOTO_BUCKET)
    .remove([avatarPhotoPath(userId)])
  if (error) throw error
}
