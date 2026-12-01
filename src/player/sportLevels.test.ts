import { describe, expect, it } from 'vitest'
import { joinSportPositions, sportPositionLabels } from './sportLevels'

describe('playing positions', () => {
  it('stores ticked positions once each, in display order', () => {
    expect(joinSportPositions(['center', 'defensa', 'center'])).toBe(
      'defensa,center',
    )
  })

  it('drops values that are not one of the four options', () => {
    expect(joinSportPositions(['delantero', 'ala'])).toBe('ala')
    expect(joinSportPositions([])).toBe('')
  })

  it('labels stored positions and keeps an older free-text answer as typed', () => {
    expect(sportPositionLabels('arquero,center')).toBe('Arquero / Center')
    expect(sportPositionLabels('Delantero')).toBe('Delantero')
    expect(sportPositionLabels(null)).toBe('')
  })
})
