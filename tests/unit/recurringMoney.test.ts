import { describe, expect, it } from 'vitest'
import type { Expense, Recurring } from '../../src/data/types'
import { billsOf, estimateFrom } from '../../src/recurring/estimate'
import { annualEstimate, incomingNames, previousYearCosts, realCosts, stillToCome } from '../../src/recurring/selectors'

const rec = (r: Partial<Recurring>) =>
  ({
    id: 'r',
    title: 'Luce',
    amountCents: 8000,
    amountType: 'variable',
    categoryId: 'casa',
    subcategoryId: null,
    frequency: { type: 'monthly', dayOfMonth: 10 },
    startDate: '2026-01-10',
    endDate: null,
    active: true,
    ...r,
  }) as Recurring

let seq = 0
const expense = (e: Partial<Expense>) =>
  ({
    id: `e${++seq}`,
    title: '',
    amountCents: 0,
    date: '2026-09-01',
    categoryId: 'casa',
    subcategoryId: null,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    ...e,
  }) as Expense

describe('bill estimate', () => {
  it('is the average of the last 3 bills, also those typed before the recurring expense', () => {
    const luce = rec({ id: 'luce' })
    const bills = billsOf(luce, [
      expense({ recurringId: 'luce', date: '2026-09-10', amountCents: 9000 }),
      expense({ recurringId: 'luce', date: '2026-08-10', amountCents: 6000 }),
      expense({ title: 'luce', date: '2026-07-10', amountCents: 7500 }),
      expense({ title: 'Luce', date: '2026-06-10', amountCents: 20000 }),
      // Not a bill: pending, another category, another title.
      expense({ recurringId: 'luce', date: '2026-10-10', amountCents: 8000, status: 'pending' }),
      expense({ title: 'Luce', categoryId: 'svago', amountCents: 100 }),
      expense({ title: 'Gas', amountCents: 100 }),
    ])
    expect(bills).toHaveLength(4)
    expect(estimateFrom(bills)).toBe(7500)
    expect(estimateFrom([])).toBeNull()
  })

  it('keeps two fixed phone lines with the same title apart', () => {
    const anna = rec({ id: 'iliad', title: 'Iliad', amountType: 'fixed', amountCents: 999 })
    const list = [expense({ title: 'Iliad', amountCents: 999 }), expense({ title: 'Iliad', amountCents: 799 })]
    expect(billsOf(anna, list).map((e) => e.amountCents)).toEqual([999])
  })
})

describe('still to come this month', () => {
  it('adds the recurring expenses due after today and this month’s bills to confirm', () => {
    const recurring = [
      rec({
        id: 'affitto',
        title: 'Affitto',
        amountType: 'fixed',
        amountCents: 60000,
        frequency: { type: 'monthly', dayOfMonth: 25 },
      }),
      rec({
        id: 'netflix',
        title: 'Netflix',
        amountType: 'fixed',
        amountCents: 699,
        frequency: { type: 'monthly', dayOfMonth: 3 },
      }),
      rec({ id: 'pausa', title: 'Palestra', active: false, frequency: { type: 'monthly', dayOfMonth: 28 } }),
      rec({ id: 'polizza', title: 'Polizza', categoryId: 'fuori', frequency: { type: 'monthly', dayOfMonth: 27 } }),
    ]
    const pending = [
      expense({ title: 'Gas', amountCents: 9000, date: '2026-10-10', status: 'pending', recurringId: 'gas' }),
      expense({ title: 'Vecchia', amountCents: 5000, date: '2026-09-10', status: 'pending', recurringId: 'gas' }),
    ]
    const incoming = stillToCome(recurring, pending, '2026-10-15', (l) => l.categoryId === 'fuori')
    expect(incoming.totalCents).toBe(60000 + 9000)
    expect(incomingNames(incoming)).toEqual(['Affitto', 'Gas'])
  })
})

describe('yearly cost', () => {
  it('estimates a whole year from the values of the recurring expense only', () => {
    expect(
      annualEstimate(rec({ amountCents: 699, amountType: 'fixed', frequency: { type: 'monthly', dayOfMonth: 3 } })),
    ).toBe(8388)
    // Start date in October, end date in December: still a whole year.
    expect(annualEstimate(rec({ amountCents: 1000, startDate: '2026-10-01', endDate: '2026-12-31' }))).toBe(12000)
    expect(annualEstimate(rec({ amountCents: 1000, frequency: { type: 'bimonthly', dayOfMonth: 10 } }))).toBe(6000)
    expect(annualEstimate(rec({ amountCents: 1000, frequency: { type: 'quarterly', dayOfMonth: 10 } }))).toBe(4000)
    expect(annualEstimate(rec({ amountCents: 1000, frequency: { type: 'yearly', dayOfMonth: 10 } }))).toBe(1000)
    expect(
      annualEstimate(
        rec({ amountCents: 1000, frequency: { type: 'specificMonths', dayOfMonth: 10, months: [1, 6, 9] } }),
      ),
    ).toBe(3000)
    expect(annualEstimate(rec({ amountCents: 1000, active: false }))).toBe(0)
  })

  it('tells what last calendar year really cost', () => {
    const netflix = rec({ id: 'netflix', title: 'Netflix', amountType: 'fixed', amountCents: 699 })
    const expenses = [
      expense({ title: 'Netflix', date: '2025-12-03', amountCents: 699 }),
      expense({ title: 'Netflix', date: '2026-01-03', amountCents: 699 }),
    ]
    const last = previousYearCosts([netflix], expenses, '2026-10-01')
    expect(last.year).toBe(2025)
    expect(last.total).toBe(699)
  })

  it('counts what was really paid, each expense once', () => {
    const recurring = [
      rec({ id: 'a', title: 'Iliad', amountType: 'fixed', amountCents: 999 }),
      rec({ id: 'b', title: 'Luce' }),
    ]
    const expenses = [
      expense({ recurringId: 'a', amountCents: 999 }),
      expense({ title: 'Iliad', amountCents: 999 }),
      expense({ title: 'Luce', amountCents: 5000 }),
      expense({ recurringId: 'b', amountCents: 7000 }),
      expense({ title: 'Conad', amountCents: 3000 }),
    ]
    expect(Object.fromEntries(realCosts(recurring, expenses))).toEqual({ a: 1998, b: 12000 })
  })
})
