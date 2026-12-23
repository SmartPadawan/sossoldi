import { describe, expect, it } from 'vitest'
import type { Category, Expense } from '../data/types'
import { budgetAlerts, budgetLines, budgetState, spentByCategory, takeUnseenAlerts } from './budget'

const cat = (id: string, budget: number | null, thresholds = [80, 100], parentId: string | null = null) =>
  ({ id, name: id, parentId, order: 0, budgetMonthlyCents: budget, alertThresholds: thresholds }) as Category

let seq = 0
const exp = (categoryId: string, amountCents: number, date = '2026-09-10', status: Expense['status'] = 'confirmed') =>
  ({ id: `e${++seq}`, categoryId, amountCents, date, status }) as Expense

describe('budget', () => {
  it('sums the confirmed spending of the month only', () => {
    const totals = spentByCategory(
      [exp('a', 100), exp('a', 50, '2026-08-31'), exp('a', 70, '2026-09-30'), exp('a', 999, '2026-09-10', 'pending')],
      '2026-09-15',
    )
    expect(totals.get('a')).toBe(170)
  })

  it('classifies the state', () => {
    expect(budgetState(0.5, [80, 100])).toBe('ok')
    expect(budgetState(0.8, [80, 100])).toBe('warning')
    expect(budgetState(1, [80, 100])).toBe('warning')
    expect(budgetState(1.01, [80, 100])).toBe('over')
    expect(budgetState(0.6, [50])).toBe('warning')
    expect(budgetState(0.95, [])).toBe('ok')
  })

  it('lists main categories with a budget, most used first', () => {
    const lines = budgetLines(
      [cat('a', 1000), cat('b', 1000), cat('c', null), cat('s', 500, [80], 'a')],
      [exp('a', 200), exp('b', 900)],
      '2026-09-15',
    )
    expect(lines.map((l) => [l.category.id, l.ratio, l.state])).toEqual([
      ['b', 0.9, 'warning'],
      ['a', 0.2, 'ok'],
    ])
  })
})

describe('budgetAlerts', () => {
  const categories = [cat('a', 10000, [50, 80, 100]), cat('b', 10000)]
  const before = [exp('a', 4000), exp('b', 1000)]

  it('reports the highest threshold just passed', () => {
    const after = [...before, exp('a', 4500)] // 40% → 85%: passes 50 and 80
    const alerts = budgetAlerts(categories, before, after, '2026-09-15')
    expect(alerts).toEqual([
      { categoryId: 'a', categoryName: 'a', threshold: 80, pct: 85, overCents: 0, month: '2026-09' },
    ])
  })

  it('reports going over the budget with the excess', () => {
    const after = [...before, exp('a', 7000)]
    const [alert] = budgetAlerts(categories, before, after, '2026-09-15')
    expect(alert).toMatchObject({ threshold: 100, pct: 110, overCents: 1000 })
  })

  it('ignores changes that pass nothing, other months and unconfirmed expenses', () => {
    expect(budgetAlerts(categories, before, [...before, exp('a', 500)], '2026-09-15')).toEqual([])
    expect(budgetAlerts(categories, before, [...before, exp('a', 9000, '2026-08-20')], '2026-09-15')).toEqual([])
    expect(
      budgetAlerts(categories, before, [...before, exp('a', 9000, '2026-09-20', 'pending')], '2026-09-15'),
    ).toEqual([])
  })

  it('shows each threshold once per category and month on the device', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    const after = [...before, exp('a', 4500)]
    const alerts = budgetAlerts(categories, before, after, '2026-09-15')
    expect(takeUnseenAlerts(alerts, storage)).toHaveLength(1)
    expect(takeUnseenAlerts(alerts, storage)).toHaveLength(0)
    expect(takeUnseenAlerts([{ ...alerts[0], month: '2026-10' }], storage)).toHaveLength(1)
  })
})
