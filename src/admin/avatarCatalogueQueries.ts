/**
 * What the Avatares screen reads and writes. Row level security decides every
 * write: communications and the general administrator may, sporting management
 * may not, and nobody may delete an avatar an account chose.
 */

import { getSupabaseClient } from '../data/supabase-client'
import { NO_CONNECTION, type Result } from './adminQueries'
import {
  AVATAR_IMAGE_MAX_SIDE,
  type AvatarOrderWrite,
  type AvatarRecord,
} from './avatarCatalogue'
import {
  MEDIA_BUCKET,
  MEDIA_MAX_BYTES,
  avatarImagePath,
  mediaRejection,
  resizedForUpload,
  tooHeavy,
} from './mediaFiles'

const REFUSED =
  'La base rechazó el cambio: tu rol no tiene permiso para editar los avatares. Comunicación y la administración general pueden; la gestión deportiva, no.'

const CHANGED_NOTHING =
  'La base no aplicó el cambio. Puede que tu rol no tenga permiso para editar los avatares, o que otra persona lo haya borrado antes.'

const IN_USE =
  'Este avatar lo eligió al menos una cuenta, así que no se puede borrar. Desactivalo: deja de ofrecerse y quien lo tenía pasa a ver sus iniciales.'

function becauseOf(error: { code?: string; message: string }): string {
  if (error.code === '42501') return REFUSED
  if (error.code === '23503') return IN_USE
  if (error.code === '23514')
    return 'La base rechazó el nombre: tiene que tener entre 1 y 60 caracteres.'
  if (error.code === '23505') return 'Ya hay un avatar con esa imagen.'
  return error.message
}

function becauseOfUpload(error: { message: string }): string {
  const said = error.message.toLowerCase()
  if (said.includes('row-level security') || said.includes('unauthorized'))
    return REFUSED
  if (said.includes('maximum allowed size') || said.includes('too large'))
    return 'El depósito rechazó el archivo por tamaño: el máximo es 5 MB por imagen.'
  if (said.includes('mime type'))
    return 'El depósito solo acepta imágenes JPG, PNG, WEBP o AVIF.'
  return error.message
}

type AvatarRow = {
  id: string
  name: string
  image_path: string
  display_order: number
  active: boolean
}

const AVATAR_COLUMNS = 'id, name, image_path, display_order, active'

function recordOf(row: AvatarRow): AvatarRecord {
  return {
    id: row.id,
    name: row.name,
    imagePath: row.image_path,
    displayOrder: row.display_order,
    active: row.active,
  }
}

/** Every avatar, inactive ones included: the panel is where they come back. */
export async function loadAvatarCatalogueAdmin(): Promise<
  Result<AvatarRecord[]>
> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('avatars')
    .select(AVATAR_COLUMNS)
    .order('display_order')
    .order('name')
    .order('id')
  if (error) return { ok: false, because: becauseOf(error) }
  return { ok: true, data: (data ?? []).map(recordOf) }
}

/**
 * The image goes up first, to a fresh path, and the row second, because the row
 * is what offers the avatar to players. A row the database refuses takes its
 * image back out of the bucket.
 */
export async function addCatalogueAvatar(
  name: string,
  file: File,
  displayOrder: number,
): Promise<Result<AvatarRecord>> {
  const rejection = mediaRejection(file)
  if (rejection !== null) return { ok: false, because: rejection }

  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const image = await resizedForUpload(file, AVATAR_IMAGE_MAX_SIDE)
  if (image.size > MEDIA_MAX_BYTES)
    return { ok: false, because: tooHeavy(file, image.size) }

  const path = avatarImagePath(file, crypto.randomUUID())
  const uploaded = await client.storage.from(MEDIA_BUCKET).upload(path, image, {
    contentType: file.type,
    upsert: false,
    cacheControl: '31536000',
  })
  if (uploaded.error)
    return { ok: false, because: becauseOfUpload(uploaded.error) }

  const { data, error } = await client
    .from('avatars')
    .insert({
      name: name.trim(),
      image_path: path,
      display_order: displayOrder,
    })
    .select(AVATAR_COLUMNS)
    .single()
  if (error) {
    const cleanup = await client.storage.from(MEDIA_BUCKET).remove([path])
    const left = cleanup.error
      ? ' La imagen quedó subida en el depósito sin usar.'
      : ''
    return { ok: false, because: becauseOf(error) + left }
  }
  return { ok: true, data: recordOf(data) }
}

async function updateAvatar(
  id: string,
  change: { name?: string; active?: boolean; display_order?: number },
): Promise<Result<null>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('avatars')
    .update(change)
    .eq('id', id)
    .select('id')
  if (error) return { ok: false, because: becauseOf(error) }
  if ((data ?? []).length === 0) return { ok: false, because: CHANGED_NOTHING }
  return { ok: true, data: null }
}

export function renameCatalogueAvatar(id: string, name: string) {
  return updateAvatar(id, { name: name.trim() })
}

export function setCatalogueAvatarActive(id: string, active: boolean) {
  return updateAvatar(id, { active })
}

/** One update per row: an upsert would have to restate every column. */
export async function saveCatalogueOrder(
  writes: readonly AvatarOrderWrite[],
): Promise<Result<null>> {
  for (const write of writes) {
    const result = await updateAvatar(write.id, {
      display_order: write.displayOrder,
    })
    if (!result.ok) return result
  }
  return { ok: true, data: null }
}

/**
 * The row first, because the database refuses it when an account chose this
 * avatar, and the image only once the row is gone.
 */
export async function deleteCatalogueAvatar(
  avatar: AvatarRecord,
): Promise<Result<{ fileLeft: boolean }>> {
  const client = await getSupabaseClient()
  if (!client) return { ok: false, because: NO_CONNECTION }

  const { data, error } = await client
    .from('avatars')
    .delete()
    .eq('id', avatar.id)
    .select('id')
  if (error) return { ok: false, because: becauseOf(error) }
  if ((data ?? []).length === 0) return { ok: false, because: CHANGED_NOTHING }

  const removed = await client.storage
    .from(MEDIA_BUCKET)
    .remove([avatar.imagePath])
  return { ok: true, data: { fileLeft: removed.error !== null } }
}
