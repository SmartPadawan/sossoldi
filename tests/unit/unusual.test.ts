import { describe, expect, it } from 'vitest'
import type { Expense } from '../../src/data/types.ts'
import { isUnusual, unusualIds, usualAmount } from '../../src/insights/unusual.ts'

let seq = 0
const expense = (title: string, date: string, amountCents: number, status: Expense['status'] = 'confirmed') =>
  ({ id: `e${++seq}`, title, date, amountCents, status }) as Expense

describe('unusual expenses', () => {
  const enel = [
    expense('Enel luce', '2026-05-10', 9000),
    expense('enel  LUCE', '2026-06-10', 9500),
    expense('Enel luce', '2026-07-10', 9200),
  ]

  it('needs three earlier expenses with the same title', () => {
    expect(usualAmount(enel.slice(0, 2), 'Enel luce', '2026-09-10')).toBeNull()
    expect(usualAmount(enel, 'Enel luce', '2026-09-10')).toBe(9200)
  })

  it('flags twice the usual, and only above 20 € of difference', () => {
    expect(isUnusual(18400, 9200)).toBe(true)
    expect(isUnusual(15000, 9200)).toBe(false)
    expect(isUnusual(240, 120)).toBe(false)
    expect(isUnusual(18400, null)).toBe(false)
  })

  it('finds the odd one in a list, ignoring pending occurrences', () => {
    const typo = expense('Enel luce', '2026-08-10', 92000)
    const pending = expense('Enel luce', '2026-09-10', 90000, 'pending')
    expect([...unusualIds([...enel, typo, pending])]).toEqual([typo.id])
  })
})
