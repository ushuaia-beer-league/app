import { describe, expect, it } from 'vitest'
import {
  AVATAR_PICK_MAX_BYTES,
  avatarPhotoPath,
  avatarPhotoRejection,
  initialsOf,
  squareCrop,
} from './avatars'

describe('avatarPhotoRejection', () => {
  it('accepts the three formats a phone or a laptop hands over', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp'])
      expect(avatarPhotoRejection({ type, size: 1000 })).toBeNull()
  })

  it('refuses anything that is not one of them, before reading it', () => {
    for (const type of ['image/gif', 'image/heic', 'application/pdf', ''])
      expect(avatarPhotoRejection({ type, size: 1000 })).toBe(
        'La foto tiene que ser JPG, PNG o WEBP.',
      )
  })

  it('refuses a file past the pick limit and accepts one exactly at it', () => {
    expect(
      avatarPhotoRejection({
        type: 'image/jpeg',
        size: AVATAR_PICK_MAX_BYTES + 1,
      }),
    ).toBe('La foto pesa más de 25 MB. Elegí una más liviana.')
    expect(
      avatarPhotoRejection({ type: 'image/jpeg', size: AVATAR_PICK_MAX_BYTES }),
    ).toBeNull()
  })

  it('refuses an empty file', () => {
    expect(avatarPhotoRejection({ type: 'image/png', size: 0 })).toBe(
      'No pudimos preparar la foto. Probá con otra.',
    )
  })
})

describe('squareCrop', () => {
  it('takes the centred square of a landscape and of a portrait image', () => {
    expect(squareCrop(400, 300)).toEqual({ sx: 50, sy: 0, side: 300 })
    expect(squareCrop(300, 401)).toEqual({ sx: 0, sy: 50, side: 300 })
  })

  it('leaves a square alone', () => {
    expect(squareCrop(256, 256)).toEqual({ sx: 0, sy: 0, side: 256 })
  })

  it('answers an empty side for an empty image', () => {
    expect(squareCrop(0, 10).side).toBe(0)
  })
})

describe('initialsOf', () => {
  it('takes the first and last word', () => {
    expect(initialsOf('Ana María Pérez')).toBe('AP')
  })

  it('reads a sheet-style name as first name then surname', () => {
    expect(initialsOf('Pérez, Ana')).toBe('AP')
  })

  it('keeps accents and one letter for a single word', () => {
    expect(initialsOf('  émilie ')).toBe('É')
  })

  it('answers a question mark when there is no name', () => {
    expect(initialsOf('')).toBe('?')
    expect(initialsOf(' , ')).toBe('?')
  })
})

describe('avatarPhotoPath', () => {
  it('is one fixed object per account, the one the bucket policy allows', () => {
    expect(avatarPhotoPath('user-1')).toBe('user-1/avatar.jpg')
  })
})
