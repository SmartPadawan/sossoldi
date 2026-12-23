import { describe, expect, it } from 'vitest'
import type { Category, Expense } from '../data/types'
import {
  breakdown,
  bucketLabel,
  bucketTitle,
  emptyBuckets,
  foldSmall,
  levelKey,
  niceTicks,
  NO_SUB,
  OTHER,
  sliceTotal,
  timeline,
  type CategoryLookup,
} from './aggregate'

function category(id: string, parentId: string | null, color = 'cerulean'): Category {
  return {
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    parentId,
    icon: 'Tag',
    color,
    order: 0,
    isSystem: id === 'generali',
    animationKey: null,
    budgetMonthlyCents: null,
    alertThresholds: [],
    special: null,
    outOfTotals: false,
    car: null,
  }
}

const categories = [
  category('casa', null, 'cerulean'),
  category('bollette', 'casa'),
  category('mutuo', 'casa'),
  category('spesa', null, 'seagrass'),
  category('svago', null, 'coral'),
  category('generali', null, 'indigo'),
]
const lookup: CategoryLookup = {
  categoryById: new Map(categories.map((c) => [c.id, c])),
  subcategoriesOf: (id) => categories.filter((c) => c.parentId === id),
}

let seq = 0
function expense(amountCents: number, categoryId: string, subcategoryId: string | null, overrides: Partial<Expense> = {}): Expense {
  seq += 1
  return {
    id: `e${seq}`,
    title: '',
    amountCents,
    date: '2026-09-10',
    categoryId,
    subcategoryId,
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
    createdAt: null,
    updatedBy: 'anna',
    updatedAt: null,
    pendingSync: false,
    ...overrides,
  }
}

const expenses = [
  expense(10000, 'casa', 'bollette'),
  expense(5000, 'casa', 'mutuo'),
  expense(2500, 'casa', null),
  expense(3000, 'spesa', null),
  expense(1000, 'svago', null),
  // A category deleted on the other phone: counts as Generali.
  expense(700, 'sparita', null),
  // A subcategory that belongs to another main category: "without subcategory".
  expense(500, 'casa', 'altro-sub'),
  // Never counted.
  expense(99999, 'casa', 'bollette', { status: 'pending', recurringId: 'r' }),
  expense(99999, 'spesa', null, { status: 'skipped', recurringId: 'r' }),
]

describe('breakdown', () => {
  it('sums main categories, biggest first, only confirmed expenses', () => {
    const slices = breakdown(expenses, null, lookup)
    expect(slices.map((s) => [s.key, s.cents])).toEqual([
      ['casa', 18000],
      ['spesa', 3000],
      ['svago', 1000],
      ['generali', 700],
    ])
    expect(sliceTotal(slices)).toBe(22700)
    expect(slices[0].share).toBeCloseTo(18000 / 22700)
    expect(slices[0].color).toBe('var(--cat-cerulean)')
    expect(slices[0].drillId).toBe('casa')
    expect(slices[1].drillId).toBeNull()
  })

  it('opens a category into its subcategories, and the totals still add up', () => {
    const slices = breakdown(expenses, 'casa', lookup)
    expect(slices.map((s) => [s.key, s.cents])).toEqual([
      ['bollette', 10000],
      ['mutuo', 5000],
      [NO_SUB, 3000],
    ])
    expect(sliceTotal(slices)).toBe(breakdown(expenses, null, lookup)[0].cents)
    // Colors follow the subcategory's position, not its rank.
    expect(slices.map((s) => s.color)).toEqual(['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)'])
    expect(slices[2].target).toEqual({ categoryId: 'casa', subcategory: { id: null } })
    expect(slices[0].target).toEqual({ categoryId: 'casa', subcategory: { id: 'bollette' } })
  })

  it('leaves out hidden categories', () => {
    const slices = breakdown(expenses, null, lookup, new Set(['casa', 'generali']))
    expect(slices.map((s) => s.key)).toEqual(['spesa', 'svago'])
    expect(levelKey(expenses[0], null, lookup, new Set(['casa']))).toBeNull()
  })
})

describe('foldSmall', () => {
  it('keeps small lists as they are and folds the tail into "Altre"', () => {
    const slices = breakdown(expenses, null, lookup)
    expect(foldSmall(slices, 6).marks).toBe(slices)
    const { marks, folded } = foldSmall(slices, 3)
    expect(marks.map((m) => [m.key, m.cents])).toEqual([
      ['casa', 18000],
      ['spesa', 3000],
      [OTHER, 1700],
    ])
    expect([...folded]).toEqual(['svago', 'generali'])
    expect(sliceTotal(marks)).toBe(sliceTotal(slices))
  })
})

describe('timeline', () => {
  it('covers the whole range with empty buckets too', () => {
    const days = emptyBuckets({ from: '2026-09-01', to: '2026-09-30' }, 'day')
    expect(days).toHaveLength(30)
    const weeks = emptyBuckets({ from: '2026-08-01', to: '2026-09-26' }, 'week')
    // Partial first week (sat 1 – sun 2 aug) and last one (21–26 sep).
    expect(weeks[0]).toMatchObject({ from: '2026-08-01', to: '2026-08-02' })
    expect(weeks.at(-1)).toMatchObject({ from: '2026-09-21', to: '2026-09-26' })
    const months = emptyBuckets({ from: '2025-11-15', to: '2026-02-10' }, 'month')
    expect(months.map((m) => [m.from, m.to])).toEqual([
      ['2025-11-15', '2025-11-30'],
      ['2025-12-01', '2025-12-31'],
      ['2026-01-01', '2026-01-31'],
      ['2026-02-01', '2026-02-10'],
    ])
  })

  it('sums per bucket and per key', () => {
    const list = [
      expense(1000, 'casa', 'bollette', { date: '2026-09-01' }),
      expense(500, 'spesa', null, { date: '2026-09-02' }),
      expense(250, 'casa', null, { date: '2026-09-07' }),
      expense(999, 'casa', null, { date: '2026-10-01' }),
    ]
    const buckets = timeline(list, { from: '2026-09-01', to: '2026-09-30' }, 'week', (e) =>
      levelKey(e, null, lookup, new Set()),
    )
    expect(buckets[0]).toMatchObject({ from: '2026-09-01', to: '2026-09-06', total: 1500 })
    expect(buckets[0].values.get('casa')).toBe(1000)
    expect(buckets[1].total).toBe(250)
    expect(buckets.reduce((s, b) => s + b.total, 0)).toBe(1750)
  })

  it('labels buckets in Italian', () => {
    const [week] = emptyBuckets({ from: '2026-09-07', to: '2026-09-13' }, 'week')
    expect(bucketLabel(week, 'week', false)).toBe('7 set')
    expect(bucketTitle(week, 'week')).toBe('7–13 set')
    const [month] = emptyBuckets({ from: '2026-09-01', to: '2026-09-30' }, 'month')
    expect(bucketLabel(month, 'month', true)).toBe('set 26')
    expect(bucketTitle(month, 'month')).toBe('settembre 2026')
  })
})

describe('niceTicks', () => {
  it('rounds the axis to clean euro steps', () => {
    expect(niceTicks(0)).toEqual([0])
    expect(niceTicks(18000)).toEqual([0, 5000, 10000, 15000, 20000])
    expect(niceTicks(95000)).toEqual([0, 25000, 50000, 75000, 100000])
    expect(niceTicks(350)).toEqual([0, 100, 200, 300, 400])
  })
})
