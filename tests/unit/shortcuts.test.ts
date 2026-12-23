import { describe, expect, it } from 'vitest'
import type { Category, Shortcut } from '../../src/data/types'
import { shortcutExpense, shortcutIcon, shortcutTarget } from '../../src/shortcuts/apply'

function category(id: string, parentId: string | null): Category {
  return {
    id,
    name: id,
    parentId,
    icon: 'tag',
    color: '#000',
    order: 0,
    isSystem: false,
    animationKey: null,
    budgetMonthlyCents: null,
    alertThresholds: [],
    special: null,
    outOfTotals: false,
    car: null,
  }
}

const categories = new Map([
  ['cibo', category('cibo', null)],
  ['bar', category('bar', 'cibo')],
  ['auto', category('auto', null)],
  ['benzina', category('benzina', 'auto')],
])

const caffe: Shortcut = {
  id: 'k1',
  title: 'Caffè',
  amountCents: 120,
  categoryId: 'cibo',
  subcategoryId: 'bar',
  note: 'al banco',
  icon: null,
  order: 0,
  createdBy: 'anna',
}

describe('shortcuts', () => {
  it('saves an expense dated today, without event', () => {
    expect(shortcutExpense(caffe, categories, '2026-10-01')).toEqual({
      title: 'Caffè',
      amountCents: 120,
      date: '2026-10-01',
      categoryId: 'cibo',
      subcategoryId: 'bar',
      note: 'al banco',
      eventId: null,
      deductible: null,
      warrantyUntil: null,
      carId: null,
      odometerKm: null,
      refuel: null,
      carDeadline: null,
    })
  })

  it('needs the form without an amount or with its category gone', () => {
    expect(shortcutExpense({ ...caffe, amountCents: null }, categories, '2026-10-01')).toBeNull()
    expect(shortcutExpense({ ...caffe, categoryId: 'deleted' }, categories, '2026-10-01')).toBeNull()
    // A subcategory id is not a main category.
    expect(shortcutExpense({ ...caffe, categoryId: 'bar' }, categories, '2026-10-01')).toBeNull()
  })

  it('drops a subcategory that now belongs to another category', () => {
    expect(shortcutTarget({ categoryId: 'cibo', subcategoryId: 'benzina' }, categories)).toEqual({
      main: categories.get('cibo'),
      sub: undefined,
    })
    expect(shortcutExpense({ ...caffe, subcategoryId: 'gone' }, categories, '2026-10-01')?.subcategoryId).toBeNull()
  })

  it('shows its own icon, else the subcategory’s, else the category’s', () => {
    const target = shortcutTarget(caffe, categories)
    expect(shortcutIcon({ icon: 'Coffee' }, target)).toBe('Coffee')
    expect(shortcutIcon({ icon: null }, target)).toBe('tag')
    expect(shortcutIcon({ icon: null }, null)).toBeUndefined()
  })
})
