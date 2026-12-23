import { describe, expect, it } from 'vitest'
import { listHouses } from './main'

const HOUSES: Record<string, string[]> = {
  amici: ['mina@example.com'],
  casa: ['anna@example.com', 'Marco@example.com'],
}

const fs = (houses: Record<string, string[]>) => ({
  list: (path: string) => {
    const house = path.split('/')[1]
    const rows = house
      ? houses[house].map((email, i) => ({ id: `u${i}`, data: { email } }))
      : Object.keys(houses).map((id) => ({ id, data: {} }))
    return rows.map((row) => ({ ...row, path: `${path}/${row.id}`, updateTime: '' }))
  },
})

describe('listHouses', () => {
  it('puts the house of whoever runs the script first', () => {
    expect(listHouses(fs(HOUSES), 'marco@example.com')).toEqual([
      { id: 'casa', emails: ['anna@example.com', 'marco@example.com'], owner: true },
      { id: 'amici', emails: ['mina@example.com'], owner: false },
    ])
    expect(listHouses(fs(HOUSES), 'mina@example.com').map((h) => [h.id, h.owner])).toEqual([
      ['amici', true],
      ['casa', false],
    ])
  })

  it('falls back to "casa" for an account outside every house', () => {
    expect(listHouses(fs(HOUSES), 'admin@example.com')[0]).toMatchObject({ id: 'casa', owner: true })
  })

  it('says so when nobody has opened the app yet', () => {
    expect(() => listHouses(fs({}), 'anna@example.com')).toThrow(/Nessuna casa/)
  })
})
