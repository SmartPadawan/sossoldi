import { describe, expect, it } from 'vitest'
import { decodeFields, encodeFields, Timestamp } from './values'

describe('Firestore values', () => {
  it('round-trips plain data', () => {
    const data = {
      title: 'Enel',
      amountCents: 4250,
      share: 0.5,
      receipt: null,
      active: true,
      months: [1, 3],
      frequency: { type: 'monthly', dayOfMonth: 5 },
      createdAt: new Timestamp('2026-09-26T10:00:00Z'),
    }
    const encoded = encodeFields(data)
    expect(encoded.amountCents).toEqual({ integerValue: '4250' })
    expect(encoded.share).toEqual({ doubleValue: 0.5 })
    expect(encoded.receipt).toEqual({ nullValue: null })
    expect(decodeFields(encoded)).toEqual(data)
  })

  it('reads empty arrays and maps sent without values', () => {
    expect(decodeFields({ a: { arrayValue: {} }, m: { mapValue: {} } })).toEqual({ a: [], m: {} })
  })
})
