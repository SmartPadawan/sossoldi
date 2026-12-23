import { describe, expect, it } from 'vitest'
import {
  filterExpenses,
  groupByDay,
  latestExpenses,
  monthSummary,
  mostUsedCategoryIds,
  NO_FILTERS,
  titleSuggestions,
} from './selectors'
import type { Expense } from './types'

let seq = 0
function expense(overrides: Partial<Expense>): Expense {
  seq += 1
  return {
    id: `e${seq}`,
    title: '',
    amountCents: 1000,
    date: '2026-09-10',
    categoryId: 'casa',
    subcategoryId: null,
    note: '',
    receipt: null,
    hasReceipt: false,
    receiptPending: false,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    eventId: null,
    deductible: null,
    warrantyUntil: null,
    importRef: null,
    carId: null,
    odometerKm: null,
    refuel: null,
    carDeadline: null,
    createdBy: 'anna',
    createdAt: new Date(2026, 8, 10, 12, 0, seq),
    updatedBy: 'anna',
    updatedAt: null,
    pendingSync: false,
    ...overrides,
  }
}

describe('monthSummary', () => {
  it('compares with the previous month up to the same day, confirmed only', () => {
    const expenses = [
      expense({ date: '2026-09-01', amountCents: 5000 }),
      expense({ date: '2026-09-15', amountCents: 6000 }),
      expense({ date: '2026-09-20', amountCents: 9999, status: 'pending', recurringId: 'r' }),
      expense({ date: '2026-08-10', amountCents: 10000 }),
      expense({ date: '2026-08-16', amountCents: 7000 }), // after "same day" (15th)
      expense({ date: '2026-10-01', amountCents: 999 }),
    ]
    const summary = monthSummary(expenses, '2026-09-15')
    expect(summary.totalCents).toBe(11000)
    expect(summary.previousToDateCents).toBe(10000)
    expect(summary.change).toBeCloseTo(0.1)
  })

  it('splits this month by author, confirmed only', () => {
    const summary = monthSummary(
      [
        expense({ date: '2026-09-01', amountCents: 5000, createdBy: 'anna' }),
        expense({ date: '2026-09-03', amountCents: 2500, createdBy: 'marta' }),
        expense({ date: '2026-09-05', amountCents: 1000, createdBy: 'anna' }),
        expense({ date: '2026-09-06', amountCents: 9999, createdBy: 'marta', status: 'skipped', recurringId: 'r' }),
        expense({ date: '2026-08-05', amountCents: 7000, createdBy: 'marta' }),
      ],
      '2026-09-15',
    )
    expect([...summary.byMember]).toEqual([
      ['anna', 6000],
      ['marta', 2500],
    ])
  })

  it('has no comparison when the previous month is empty', () => {
    expect(monthSummary([expense({ date: '2026-09-02' })], '2026-09-15').change).toBeNull()
  })
})

describe('latestExpenses', () => {
  it('orders by date then insertion time, skipping unconfirmed ones', () => {
    const a = expense({ date: '2026-09-10', createdAt: new Date(2026, 8, 10, 9) })
    const b = expense({ date: '2026-09-10', createdAt: new Date(2026, 8, 10, 18) })
    const c = expense({ date: '2026-09-12' })
    const d = expense({ date: '2026-09-13', status: 'skipped', recurringId: 'r' })
    expect(latestExpenses([a, b, c, d], 5).map((e) => e.id)).toEqual([c.id, b.id, a.id])
  })
})

describe('mostUsedCategoryIds', () => {
  it('counts the last 60 days only', () => {
    const expenses = [
      expense({ categoryId: 'alimentari', date: '2026-09-01' }),
      expense({ categoryId: 'alimentari', date: '2026-08-20' }),
      expense({ categoryId: 'casa', date: '2026-09-02' }),
      expense({ categoryId: 'salute', date: '2026-06-01' }),
    ]
    expect(mostUsedCategoryIds(expenses, '2026-09-15')).toEqual(['alimentari', 'casa'])
  })
})

describe('titleSuggestions', () => {
  it('suggests past titles with the last category used, prefix matches first', () => {
    const expenses = [
      expense({ title: 'Enel', categoryId: 'casa', subcategoryId: 'casa-bollette', date: '2026-08-01' }),
      expense({ title: 'enel ', categoryId: 'casa', subcategoryId: 'casa-bollette', date: '2026-09-01' }),
      expense({ title: 'Benzina', categoryId: 'trasporti', subcategoryId: null }),
      expense({ title: 'Pranzo Enelsa', categoryId: 'tempo-libero' }),
    ]
    const suggestions = titleSuggestions(expenses, 'ene')
    expect(suggestions.map((s) => s.title)).toEqual(['enel ', 'Pranzo Enelsa'])
    expect(suggestions[0]).toMatchObject({ categoryId: 'casa', subcategoryId: 'casa-bollette' })
    expect(titleSuggestions(expenses, 'benz')[0].categoryId).toBe('trasporti')
    expect(titleSuggestions(expenses, '')).toEqual([])
  })
})

describe('groupByDay', () => {
  it('groups newest day first with day totals', () => {
    const groups = groupByDay([
      expense({ date: '2026-09-10', amountCents: 100 }),
      expense({ date: '2026-09-12', amountCents: 200 }),
      expense({ date: '2026-09-10', amountCents: 300 }),
    ])
    expect(groups.map((g) => [g.date, g.totalCents, g.expenses.length])).toEqual([
      ['2026-09-12', 200, 1],
      ['2026-09-10', 400, 2],
    ])
  })
})

describe('filterExpenses', () => {
  const list = [
    expense({ title: 'Caffè al bar', note: '', categoryId: 'tempo-libero', createdBy: 'marco', date: '2026-09-01' }),
    expense({ title: 'Spesa', note: 'detersivo', categoryId: 'alimentari', hasReceipt: true, date: '2026-09-05' }),
    expense({ title: 'Mutuo', categoryId: 'casa', status: 'pending', recurringId: 'r', date: '2026-09-05' }),
  ]

  it('searches title and note without accents', () => {
    expect(filterExpenses(list, { ...NO_FILTERS, search: 'caffe' })).toHaveLength(1)
    expect(filterExpenses(list, { ...NO_FILTERS, search: 'DETERSIVO' })).toHaveLength(1)
  })

  it('filters by period, category, receipt and author, never showing unconfirmed ones', () => {
    expect(filterExpenses(list, NO_FILTERS)).toHaveLength(2)
    expect(filterExpenses(list, { ...NO_FILTERS, from: '2026-09-02', to: '2026-09-30' })).toHaveLength(1)
    expect(filterExpenses(list, { ...NO_FILTERS, categoryIds: ['tempo-libero'] })).toHaveLength(1)
    expect(filterExpenses(list, { ...NO_FILTERS, receipt: 'with' })[0].title).toBe('Spesa')
    expect(filterExpenses(list, { ...NO_FILTERS, receipt: 'without' })[0].title).toBe('Caffè al bar')
    expect(filterExpenses(list, { ...NO_FILTERS, createdBy: ['marco'] })).toHaveLength(1)
  })
})
