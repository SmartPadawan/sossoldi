import { describe, expect, it } from 'vitest'
import type { Expense } from '../../src/data/types.ts'
import { eventSummary } from '../../src/events/summary.ts'

const expense = (id: string, date: string, categoryId: string, amountCents: number) =>
  ({ id, date, categoryId, amountCents }) as Expense

describe('eventSummary', () => {
  it('totals the event, its dates and its categories (biggest first)', () => {
    const summary = eventSummary([
      expense('a', '2026-08-12', 'casa', 20000),
      expense('b', '2026-08-10', 'trasporti', 9000),
      expense('c', '2026-08-15', 'casa', 5000),
      expense('d', '2026-08-11', 'tempo-libero', 30000),
    ])
    expect(summary.totalCents).toBe(64000)
    expect(summary.count).toBe(4)
    expect(summary.from).toBe('2026-08-10')
    expect(summary.to).toBe('2026-08-15')
    expect(summary.byCategory).toEqual([
      { categoryId: 'tempo-libero', cents: 30000 },
      { categoryId: 'casa', cents: 25000 },
      { categoryId: 'trasporti', cents: 9000 },
    ])
  })

  it('is empty for an event without expenses', () => {
    expect(eventSummary([])).toEqual({ totalCents: 0, count: 0, from: null, to: null, byCategory: [] })
  })
})
