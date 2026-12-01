import { describe, expect, it } from 'vitest'
import {
  avatarNameProblem,
  movedAvatar,
  nextAvatarOrder,
  sortedAvatars,
  type AvatarRecord,
} from './avatarCatalogue'

function avatar(id: string, displayOrder: number, name = id): AvatarRecord {
  return {
    id,
    name,
    imagePath: `avatars/${id}.png`,
    displayOrder,
    active: true,
  }
}

describe('avatarNameProblem', () => {
  it('accepts a name of one to sixty characters, counted after trimming', () => {
    expect(avatarNameProblem('Tejo')).toBeNull()
    expect(avatarNameProblem(`  ${'a'.repeat(60)}  `)).toBeNull()
  })

  it('refuses a blank name and one past sixty characters', () => {
    expect(avatarNameProblem('   ')).toMatch(/Poné un nombre/)
    expect(avatarNameProblem('a'.repeat(61))).toMatch(/hasta 60/)
  })
})

describe('sortedAvatars', () => {
  it('orders by position and breaks ties by name', () => {
    const list = [
      avatar('c', 1, 'Cerveza'),
      avatar('b', 0, 'Tejo'),
      avatar('a', 0, 'Arco'),
    ]
    expect(sortedAvatars(list).map((row) => row.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('nextAvatarOrder', () => {
  it('puts a new avatar after the last one, and first in an empty catalogue', () => {
    expect(nextAvatarOrder([])).toBe(0)
    expect(nextAvatarOrder([avatar('a', 0), avatar('b', 7)])).toBe(8)
  })
})

describe('movedAvatar', () => {
  it('swaps two neighbours and writes only the rows whose number changed', () => {
    const moved = movedAvatar(
      [avatar('a', 0), avatar('b', 1), avatar('c', 2)],
      'c',
      -1,
    )

    expect(moved?.avatars.map((row) => row.id)).toEqual(['a', 'c', 'b'])
    expect(moved?.writes).toEqual([
      { id: 'c', displayOrder: 1 },
      { id: 'b', displayOrder: 2 },
    ])
  })

  it('renumbers tied orders so the swap sticks', () => {
    const moved = movedAvatar([avatar('a', 0), avatar('b', 0)], 'a', 1)

    expect(moved?.avatars.map((row) => [row.id, row.displayOrder])).toEqual([
      ['b', 0],
      ['a', 1],
    ])
    expect(moved?.writes).toEqual([{ id: 'a', displayOrder: 1 }])
  })

  it('refuses to move past either end or an avatar that is not there', () => {
    const list = [avatar('a', 0), avatar('b', 1)]
    expect(movedAvatar(list, 'a', -1)).toBeNull()
    expect(movedAvatar(list, 'b', 1)).toBeNull()
    expect(movedAvatar(list, 'z', 1)).toBeNull()
  })
})
