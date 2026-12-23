import { describe, expect, it } from 'vitest'
import {
  groupByDay,
  inTotals,
  isOutOfTotals,
  monthSummary,
  outOfTotalsIds,
  outOfTotalsInRange,
} from '../../src/data/selectors'
import type { Category, Expense } from '../../src/data/types'

const cat = (id: string, parentId: string | null, outOfTotals = false) => ({ id, parentId, outOfTotals }) as Category
const expense = (id: string, amountCents: number, categoryId: string, subcategoryId: string | null = null) =>
  ({ id, amountCents, categoryId, subcategoryId, date: '2026-09-10', status: 'confirmed', createdBy: 'anna' }) as Expense

describe('categories "fuori dai totali"', () => {
  const categories = [
    cat('risparmio', null),
    cat('polizza', 'risparmio', true),
    cat('fondo', 'risparmio'),
    cat('carta', null, true),
    cat('nexi', 'carta'),
    cat('spesa', null),
  ]
  const out = outOfTotalsIds(categories)
  const list = [
    expense('a', 5000, 'spesa'),
    expense('b', 20000, 'risparmio', 'polizza'),
    expense('c', 3000, 'risparmio', 'fondo'),
    expense('d', 9000, 'carta', 'nexi'),
    expense('e', 1000, 'carta'),
  ]

  it('marks the subcategories of a main category out of totals', () => {
    expect([...out].sort()).toEqual(['carta', 'nexi', 'polizza'])
    expect(list.filter((e) => isOutOfTotals(e, out)).map((e) => e.id)).toEqual(['b', 'd', 'e'])
  })

  it('leaves them out of the month total, not out of the lists', () => {
    expect(monthSummary(inTotals(list, out), '2026-09-20').totalCents).toBe(8000)
    expect(outOfTotalsInRange(list, out, '2026-09-01', '2026-10-01')).toBe(30000)
    const [day] = groupByDay(list, out)
    expect(day.expenses).toHaveLength(5)
    expect(day.totalCents).toBe(8000)
  })
})
