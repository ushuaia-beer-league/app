import type { StringKey } from '../i18n/language'

/**
 * A player's avatar: a picture from the league's catalogue, or the player's own
 * photo. The photo is personal data, so it lives in a private bucket and is read
 * through short-lived signed URLs; the catalogue is public.
 *
 * The rules that matter are in `20261201000000_player_avatars.sql`: the bucket
 * takes JPEG only, up to 256 KB, at `<user_id>/avatar.jpg`, and only the owner
 * writes there. This file refuses the same things earlier, with a sentence the
 * player can act on, and turns whatever they pick into that one shape.
 */

export const AVATAR_PHOTO_BUCKET = 'avatar-photos'

/** The side of the stored square, enough for a sharp badge on a dense phone. */
export const AVATAR_PHOTO_SIDE = 256

/** The bucket's `file_size_limit`. */
export const AVATAR_PHOTO_MAX_BYTES = 256 * 1024

/** What a player may pick. Anything else is refused before it is read. */
export const AVATAR_PHOTO_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const

/**
 * What the picker accepts before the crop: a phone photograph is several
 * megabytes and the crop is what brings it down.
 */
export const AVATAR_PICK_MAX_BYTES = 25 * 1024 * 1024

const JPEG_QUALITY = 0.85

export function avatarPhotoPath(userId: string): string {
  return `${userId}/avatar.jpg`
}

export function avatarPhotoRejection(file: {
  type: string
  size: number
}): StringKey | null {
  if (!(AVATAR_PHOTO_TYPES as readonly string[]).includes(file.type))
    return 'La foto tiene que ser JPG, PNG o WEBP.'
  if (file.size > AVATAR_PICK_MAX_BYTES)
    return 'La foto pesa más de 25 MB. Elegí una más liviana.'
  if (file.size === 0) return 'No pudimos preparar la foto. Probá con otra.'
  return null
}

/** The centred square of an image, which is what a round badge shows. */
export function squareCrop(
  width: number,
  height: number,
): { sx: number; sy: number; side: number } {
  const side = Math.min(width, height)
  return {
    sx: Math.floor((width - side) / 2),
    sy: Math.floor((height - side) / 2),
    side,
  }
}

/**
 * Up to two letters for the badge of an account with no avatar. A name written
 * the way the league's sheets write it ("Pérez, Ana") is read as "Ana Pérez".
 */
export function initialsOf(name: string): string {
  const [before = '', after] = name.split(',', 2)
  const ordered = after === undefined ? before : `${after} ${before}`
  const words = ordered.trim().split(/\s+/).filter(Boolean)
  const letter = (word: string | undefined) => Array.from(word ?? '')[0] ?? ''
  const initials =
    letter(words[0]) + (words.length > 1 ? letter(words.at(-1)) : '')
  return initials === '' ? '?' : initials.toLocaleUpperCase('es-AR')
}

/**
 * The picked photo as the bucket wants it: the centred square, scaled to
 * `AVATAR_PHOTO_SIDE`, re-encoded as JPEG on a white background so a
 * transparent PNG does not turn black. Throws when the browser cannot do it;
 * unlike the gallery, there is no "upload the original instead", because the
 * original would not fit the bucket.
 */
export async function squareAvatarPhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file, {
    imageOrientation: 'from-image',
  })
  try {
    const { sx, sy, side } = squareCrop(bitmap.width, bitmap.height)
    if (side === 0) throw new Error('Empty image')
    const target = Math.min(side, AVATAR_PHOTO_SIDE)
    const canvas = document.createElement('canvas')
    canvas.width = target
    canvas.height = target
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No 2D context')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, target, target)
    context.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    )
    if (!blob || blob.type !== 'image/jpeg') throw new Error('No JPEG encoder')
    return blob
  } finally {
    bitmap.close()
  }
}
