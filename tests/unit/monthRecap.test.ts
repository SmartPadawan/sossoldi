import { describe, expect, it } from 'vitest'
import type { Expense } from '../../src/data/types.ts'
import { monthRecap, recapDue, recapMonths } from '../../src/insights/monthRecap.ts'

const expense = (date: string, categoryId: string, amountCents: number, status: Expense['status'] = 'confirmed') =>
  ({ id: `${date}-${categoryId}-${amountCents}`, date, categoryId, amountCents, status }) as Expense

describe('monthRecap', () => {
  it('is due only in the first seven days of the month', () => {
    expect(recapDue('2026-10-01')).toBe(true)
    expect(recapDue('2026-10-07')).toBe(true)
    expect(recapDue('2026-10-08')).toBe(false)
  })

  it('recaps the previous month, across a year change too', () => {
    expect(recapMonths('2026-01-03')).toEqual({ month: '2025-12-01', before: '2025-11-01', end: '2026-01-01' })
  })

  it('totals last month, compares it with the one before and ranks the categories', () => {
    const recap = monthRecap(
      [
        expense('2026-09-02', 'alimentari', 30000),
        expense('2026-09-10', 'casa', 50000),
        expense('2026-09-12', 'alimentari', 10000),
        expense('2026-09-20', 'trasporti', 5000),
        expense('2026-09-21', 'salute', 5000),
        expense('2026-09-25', 'casa', 99999, 'pending'),
        expense('2026-08-15', 'casa', 80000),
        expense('2026-10-01', 'casa', 1000),
      ],
      '2026-10-03',
    )
    expect(recap).toEqual({
      month: '2026-09-01',
      totalCents: 100000,
      previousCents: 80000,
      top: [
        { categoryId: 'casa', cents: 50000, share: 0.5 },
        { categoryId: 'alimentari', cents: 40000, share: 0.4 },
        { categoryId: 'trasporti', cents: 5000, share: 0.05 },
      ],
    })
  })

  it('has nothing to say about an empty month', () => {
    expect(monthRecap([expense('2026-08-15', 'casa', 80000)], '2026-10-03')).toBeNull()
  })
})
