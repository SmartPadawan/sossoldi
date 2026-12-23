import { describe, expect, it } from 'vitest'
import type { Category, Expense } from './model'
import {
  compare,
  monthlyFileName,
  monthlyReport,
  previousMonth,
  receiptFileName,
  receiptIdFromName,
  yearlyFileName,
  yearlyReport,
} from './report'

const categories: Category[] = [
  { id: 'casa', name: 'Economia di casa', parentId: null, order: 1, budgetMonthlyCents: 50000, outOfTotals: false },
  { id: 'bollette', name: 'Bollette', parentId: 'casa', order: 0, budgetMonthlyCents: null, outOfTotals: false },
  { id: 'mutuo', name: 'Affitto/Mutuo', parentId: 'casa', order: 1, budgetMonthlyCents: null, outOfTotals: false },
  { id: 'spesa', name: 'Alimentari', parentId: null, order: 2, budgetMonthlyCents: null, outOfTotals: false },
  { id: 'svago', name: 'Tempo libero', parentId: null, order: 3, budgetMonthlyCents: 10000, outOfTotals: false },
  { id: 'generali', name: 'Generali', parentId: null, order: 1000, budgetMonthlyCents: null, outOfTotals: false },
]
const lookup = { categories, members: [{ uid: 'anna', email: 'f@x.it', displayName: 'Anna' }] }

let seq = 0
function e(amountCents: number, date: string, categoryId: string, subcategoryId: string | null = null, extra: Partial<Expense> = {}): Expense {
  seq += 1
  return {
    id: `e${seq}`,
    title: '',
    amountCents,
    date,
    categoryId,
    subcategoryId,
    note: '',
    receipt: null,
    status: 'confirmed',
    recurringId: null,
    eventId: null,
    deductible: false,
    createdBy: 'anna',
    ...extra,
  }
}

describe('events in the monthly report', () => {
  const withEvents = { ...lookup, events: [{ id: 'puglia', name: 'Vacanza Puglia' }, { id: 'festa', name: 'Festa' }] }

  it('gives each event with expenses in the month its own section, biggest first', () => {
    const current = [
      e(20000, '2026-09-02', 'svago', null, { eventId: 'puglia', title: 'Hotel' }),
      e(4000, '2026-09-03', 'spesa', null, { eventId: 'puglia', title: 'Spesa' }),
      e(6000, '2026-09-04', 'svago', null, { eventId: 'puglia' }),
      e(3000, '2026-09-05', 'spesa', null, { eventId: 'festa' }),
      e(9999, '2026-09-06', 'spesa', null, { eventId: 'puglia', status: 'pending', recurringId: 'r' }),
      e(5000, '2026-09-07', 'casa'),
      // Its event was deleted: no section, no name in the detail.
      e(1000, '2026-09-08', 'spesa', null, { eventId: 'gone' }),
    ]
    const r = monthlyReport({ year: 2026, month: 9, current, previous: [], lastYear: [] }, withEvents)
    expect(r.events.map((ev) => [ev.name, ev.total, ev.count])).toEqual([
      ['Vacanza Puglia', 30000, 3],
      ['Festa', 3000, 1],
    ])
    expect(r.events[0].categories).toEqual([
      { name: 'Tempo libero', total: 26000 },
      { name: 'Alimentari', total: 4000 },
    ])
    expect(r.events[0].detail.map((d) => d.title)).toEqual(['Hotel', 'Spesa', 'Tempo libero'])
    expect(r.detail.map((d) => d.event)).toEqual(['Vacanza Puglia', 'Vacanza Puglia', 'Vacanza Puglia', 'Festa', '', ''])
  })

  it('has no event sections without events', () => {
    const r = monthlyReport({ year: 2026, month: 9, current: [e(100, '2026-09-01', 'casa')], previous: [], lastYear: [] }, lookup)
    expect(r.events).toEqual([])
  })
})

describe('monthly report', () => {
  const current = [
    e(10000, '2026-09-05', 'casa', 'bollette', { title: 'Enel', receipt: { path: 'households/casa/receipts/x/a.webp' } }),
    e(30000, '2026-09-10', 'casa', 'mutuo', { recurringId: 'r1' }),
    e(2000, '2026-09-11', 'casa'),
    e(4000, '2026-09-12', 'spesa'),
    e(700, '2026-09-13', 'cancellata'),
    e(99999, '2026-09-14', 'casa', 'bollette', { status: 'pending', recurringId: 'r2' }),
  ]
  const previous = [e(20000, '2026-08-03', 'casa', 'bollette'), e(6000, '2026-08-20', 'spesa')]

  it('sums, counts and compares only confirmed expenses', () => {
    const r = monthlyReport({ year: 2026, month: 9, current, previous, lastYear: [] }, lookup)
    expect(r.period).toMatchObject({ from: '2026-09-01', to: '2026-09-30', label: 'Settembre 2026' })
    expect(r.total).toBe(46700)
    expect(r.count).toBe(5)
    expect(r.average).toBe(9340)
    expect(r.max?.amountCents).toBe(30000)
    expect(r.vsPrevious).toEqual({ base: 26000, diff: 20700, pct: 20700 / 26000 })
    // No data a year earlier: n/d, never zero.
    expect(r.vsLastYear).toEqual({ base: null, diff: null, pct: null })
  })

  it('lists categories with budget and subcategories, totals adding up', () => {
    const r = monthlyReport({ year: 2026, month: 9, current, previous, lastYear: [] }, lookup)
    expect(r.categories.map((c) => [c.name, c.total, c.diffPrevious])).toEqual([
      ['Economia di casa', 42000, 22000],
      ['Alimentari', 4000, -2000],
      // Budget set but nothing spent: listed anyway.
      ['Tempo libero', 0, 0],
      ['Generali', 700, 700],
    ])
    const casa = r.categories[0]
    expect(casa.budgetUsed).toBeCloseTo(0.84)
    expect(casa.diffLastYear).toBeNull()
    expect(casa.subs.map((s) => [s.name, s.total, s.diffPrevious])).toEqual([
      ['Bollette', 10000, -10000],
      ['Affitto/Mutuo', 30000, 30000],
      ['Senza sottocategoria', 2000, 2000],
    ])
    expect(casa.subs.reduce((t, s) => t + s.total, 0)).toBe(casa.total)
    expect(r.categories.reduce((t, c) => t + c.total, 0)).toBe(r.total)
  })

  it('writes a detail row per confirmed expense', () => {
    const r = monthlyReport({ year: 2026, month: 9, current, previous: [], lastYear: [] }, lookup)
    expect(r.detail).toHaveLength(5)
    expect(r.detail[0]).toMatchObject({
      date: '2026-09-05',
      title: 'Enel',
      category: 'Economia di casa',
      subcategory: 'Bollette',
      author: 'Anna',
      recurring: false,
      receiptPath: 'households/casa/receipts/x/a.webp',
    })
    // No title: the subcategory, else the category name.
    expect(r.detail[1]).toMatchObject({ title: 'Affitto/Mutuo', recurring: true })
    expect(r.detail[4]).toMatchObject({ title: 'Generali', category: 'Generali' })
    expect(r.vsPrevious.base).toBeNull()
  })
})

describe('yearly report', () => {
  it('builds the month × category matrix and the extremes', () => {
    const current = [
      e(10000, '2026-01-10', 'casa'),
      e(5000, '2026-03-02', 'spesa'),
      e(2500, '2026-03-20', 'casa', 'bollette'),
      e(40000, '2026-12-24', 'svago'),
    ]
    const previous = [e(50000, '2025-06-01', 'casa')]
    const r = yearlyReport(2026, current, previous, lookup)
    expect(r.total).toBe(57500)
    expect(r.monthlyAverage).toBe(Math.round(57500 / 12))
    expect(r.monthTotals[0]).toBe(10000)
    expect(r.monthTotals[2]).toBe(7500)
    expect(r.maxMonth).toEqual({ month: 12, total: 40000 })
    expect(r.minMonth).toEqual({ month: 3, total: 7500 })
    expect(r.matrix.find((m) => m.name === 'Economia di casa')?.months.slice(0, 3)).toEqual([10000, 0, 2500])
    expect(r.matrix.reduce((t, m) => t + m.total, 0)).toBe(r.total)
    const casa = r.categories.find((c) => c.name === 'Economia di casa')
    expect(casa).toMatchObject({ total: 12500, budgetYear: 600000 })
    expect(casa?.vsPreviousYear).toEqual({ base: 50000, diff: -37500, pct: -0.75 })
    // A category with nothing the year before: base 0, no percentage.
    expect(r.categories.find((c) => c.name === 'Tempo libero')?.vsPreviousYear).toEqual({ base: 0, diff: 40000, pct: null })
  })

  it('has nothing to compare with in the first year', () => {
    const r = yearlyReport(2026, [e(100, '2026-05-01', 'spesa')], [], lookup)
    expect(r.vsPreviousYear).toEqual({ base: null, diff: null, pct: null })
    expect(r.categories.every((c) => c.vsPreviousYear.base === null)).toBe(true)
  })

  it('collects the deductible expenses for the 730', () => {
    const receipt = { path: 'households/casa/receipts/x.webp' }
    const r = yearlyReport(
      2026,
      [
        e(2500, '2026-02-01', 'spesa', null, { deductible: true, receipt }),
        e(8000, '2026-04-10', 'spesa', null, { deductible: true }),
        e(1000, '2026-05-01', 'spesa'),
        e(9900, '2026-06-01', 'spesa', null, { deductible: true, status: 'skipped', recurringId: 'r' }),
      ],
      [],
      lookup,
    )
    expect(r.tax).toMatchObject({ total: 10500, count: 2, missingReceipts: 1 })
    expect(r.tax.categories).toEqual([{ name: 'Alimentari', total: 10500, count: 2 }])
    expect(r.tax.detail.map((d) => d.amountCents)).toEqual([2500, 8000])
  })
})

describe('bilancio in the yearly report', () => {
  const start = [{ name: 'Conto', amountCents: 1_500_000 }]
  const end = [
    { name: 'Conto', amountCents: 1_835_050 },
    { name: 'Carta di credito', amountCents: -35_050 },
  ]
  const year = [e(3_000_000, '2027-05-01', 'spesa'), e(5_000, '2027-06-01', 'spesa', null, { status: 'pending', recurringId: 'r' })]

  it('has no sheet without balances, nor before the first year-end ones', () => {
    expect(yearlyReport(2027, year, [], lookup).bilancio).toBeNull()
    expect(yearlyReport(2025, [], [], lookup, { start: null, end: null }).bilancio).toBeNull()
  })

  it('computes it like the app, counting only confirmed expenses', () => {
    const r = yearlyReport(2027, year, [], lookup, { start, end })
    expect(r.bilancio).toMatchObject({ start: 1_500_000, end: 1_800_000 })
    expect(r.bilancio?.result).toMatchObject({ savedCents: 300_000, spentCents: 3_000_000, incomeCents: 3_300_000 })
  })

  it('tells how much of the total is invested', () => {
    const plan = { name: 'Piano di accumulo', amountCents: 200_000, investment: true }
    const r = yearlyReport(2027, year, [], lookup, { start, end: [...end, plan] })
    expect(r.bilancio).toMatchObject({ end: 2_000_000, investedStart: 0, investedEnd: 200_000 })
    expect(r.bilancio?.result?.savedCents).toBe(500_000)
  })

  it('shows what is there when a year end is missing', () => {
    expect(yearlyReport(2026, [], [], lookup, { start: null, end }).bilancio).toEqual({
      start: null,
      end: 1_800_000,
      investedStart: null,
      investedEnd: 0,
      result: null,
    })
    expect(yearlyReport(2027, year, [], lookup, { start, end: null }).bilancio).toEqual({
      start: 1_500_000,
      end: null,
      investedStart: 0,
      investedEnd: null,
      result: null,
    })
  })
})

describe('helpers', () => {
  it('names files and receipts', () => {
    expect(monthlyFileName(2026, 9)).toBe('So’ssoldi 2026-09 Settembre')
    expect(yearlyFileName(2026)).toBe('So’ssoldi 2026 – Annuale')
    const name = receiptFileName({ date: '2026-09-12', title: 'Enel / luce: "set"', id: 'abc123', receiptPath: 'x/y.WEBP' })
    expect(name).toBe('2026-09-12 Enel luce set (abc123).webp')
    expect(receiptIdFromName(name)).toBe('abc123')
    expect(receiptIdFromName('altro file.jpg')).toBeNull()
  })

  it('knows the previous month and compares', () => {
    expect(previousMonth(2026, 1)).toEqual({ year: 2025, month: 12 })
    expect(previousMonth(2026, 9)).toEqual({ year: 2026, month: 8 })
    expect(compare(100, [])).toEqual({ base: null, diff: null, pct: null })
  })
})

describe('fuori dai totali', () => {
  const withOut: Category[] = [
    ...categories,
    { id: 'risparmio', name: 'Risparmio', parentId: null, order: 4, budgetMonthlyCents: null, outOfTotals: false },
    { id: 'polizza', name: 'Polizza vita', parentId: 'risparmio', order: 0, budgetMonthlyCents: null, outOfTotals: true },
    { id: 'carta', name: 'Carta di credito', parentId: null, order: 5, budgetMonthlyCents: null, outOfTotals: true },
    { id: 'nexi', name: 'Nexi', parentId: 'carta', order: 0, budgetMonthlyCents: null, outOfTotals: false },
  ]
  const look = { ...lookup, categories: withOut }

  it('lists them in the detail but leaves them out of totals and categories', () => {
    const r = monthlyReport(
      {
        year: 2026,
        month: 9,
        current: [e(5000, '2026-09-02', 'spesa'), e(20000, '2026-09-05', 'risparmio', 'polizza'), e(9000, '2026-09-15', 'carta', 'nexi')],
        previous: [e(20000, '2026-08-05', 'risparmio', 'polizza')],
        lastYear: [],
      },
      look,
    )
    expect(r.total).toBe(5000)
    expect(r.count).toBe(1)
    expect(r.max?.amountCents).toBe(5000)
    expect(r.detail).toHaveLength(3)
    expect(r.detail.filter((d) => d.outOfTotals)).toHaveLength(2)
    expect(r.categories.map((c) => c.id)).not.toContain('carta')
    expect(r.vsPrevious.base).toBeNull()
    expect(r.outOfTotals).toEqual({
      total: 29000,
      count: 2,
      categories: [
        { name: 'Risparmio › Polizza vita', total: 20000 },
        { name: 'Carta di credito › Nexi', total: 9000 },
      ],
    })
  })

  it('keeps a deductible expense in the 730 sheet', () => {
    const r = yearlyReport(2026, [e(3000, '2026-03-01', 'carta', null, { deductible: true })], [], look)
    expect(r.total).toBe(0)
    expect(r.tax.total).toBe(3000)
    expect(r.outOfTotals.total).toBe(3000)
  })
})
