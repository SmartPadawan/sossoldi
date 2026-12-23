import { describe, expect, it } from 'vitest'
import { toJson } from './json'

describe('backup toJson', () => {
  it('turns timestamps into ISO strings, deep', () => {
    const ts = { toDate: () => new Date('2026-09-26T10:00:00Z') }
    expect(
      toJson({ amountCents: 4250, createdAt: ts, receipt: { path: 'x', uploadedAt: ts }, months: [1, 3], note: null }),
    ).toEqual({
      amountCents: 4250,
      createdAt: '2026-09-26T10:00:00.000Z',
      receipt: { path: 'x', uploadedAt: '2026-09-26T10:00:00.000Z' },
      months: [1, 3],
      note: null,
    })
  })
})
