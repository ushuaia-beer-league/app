import { describe, expect, it } from 'vitest'
import {
  categoriesInUse,
  filterPlayerSegments,
  parseCategory,
  sportLevelLabel,
} from './playerSegments'

const players = [
  {
    record_key: '1',
    full_name: 'Pérez Ana',
    sport_level: 'principiante',
    category: 1,
  },
  {
    record_key: '2',
    full_name: 'Alonso Lis',
    sport_level: 'intermedio',
    category: 1,
  },
  {
    record_key: '3',
    full_name: 'Ana Borda',
    sport_level: 'principiante',
    category: null,
  },
  {
    record_key: '4',
    full_name: 'Jugador sin nivel',
    sport_level: null,
    category: 3,
  },
]

describe('sporting segments', () => {
  it('can combine level, category, and name', () => {
    expect(
      filterPlayerSegments(players, {
        level: 'principiante',
        category: '1',
        name: 'ana',
      }).map((row) => row.record_key),
    ).toEqual(['1'])
  })

  it('returns everybody when no filter is set', () => {
    expect(
      filterPlayerSegments(players, { level: '', category: '', name: ' ' }),
    ).toHaveLength(4)
  })

  it('finds unclassified records with the unknown and uncategorized filters', () => {
    expect(
      filterPlayerSegments(players, {
        level: 'unknown',
        category: '',
        name: '',
      }).map((row) => row.record_key),
    ).toEqual(['4'])
    expect(
      filterPlayerSegments(players, {
        level: '',
        category: 'uncategorized',
        name: '',
      }).map((row) => row.record_key),
    ).toEqual(['3'])
  })

  it('returns nothing when the combination matches nobody', () => {
    expect(
      filterPlayerSegments(players, {
        level: 'avanzado',
        category: '1',
        name: '',
      }),
    ).toEqual([])
  })

  it('lists the categories in use once, ascending', () => {
    expect(categoriesInUse(players)).toEqual([1, 3])
    expect(categoriesInUse([])).toEqual([])
  })

  it('labels levels and names a missing or unknown one', () => {
    expect(sportLevelLabel('avanzado')).toBe('Avanzado')
    expect(sportLevelLabel(null)).toBe('Sin nivel')
    expect(sportLevelLabel('experto')).toBe('Sin nivel')
  })
})

describe('reading a typed category', () => {
  it.each(['1', ' 12 ', '2147483647'])('accepts %j', (text) => {
    expect(parseCategory(text)).toEqual({
      ok: true,
      category: Number(text.trim()),
    })
  })

  it('reads an empty field as clearing the category', () => {
    expect(parseCategory('   ')).toEqual({ ok: true, category: null })
  })

  it.each(['0', '-1', '1.5', '1e2', 'dos', '2147483648'])(
    'refuses %j',
    (text) => {
      expect(parseCategory(text)).toEqual({ ok: false })
    },
  )
})
