import { describe, expect, it } from 'vitest'
import { membershipCsv } from './membershipExport'

describe('membership CSV', () => {
  it('quotes cells and neutralizes spreadsheet formulas', () => {
    expect(
      membershipCsv([
        ['Nombre', 'Teléfono'],
        ['Eva, "Eve"\nPérez', '+54 2901'],
        ['  =2+2', null],
      ]),
    ).toBe(
      '\ufeff"Nombre","Teléfono"\r\n"Eva, ""Eve""\nPérez","\'+54 2901"\r\n"\'  =2+2",""\r\n',
    )
  })
})
