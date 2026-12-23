import { describe, expect, it } from 'vitest'
import type { Expense, Recurring } from '../data/types'
import { describeFrequency, generationMessage, toConfirm, upcoming } from './selectors'

function occurrence(id: string, overrides: Partial<Expense>): Expense {
  return {
    id,
    title: id,
    amountCents: 1000,
    date: '2026-09-05',
    categoryId: 'casa',
    subcategoryId: null,
    note: '',
    receipt: null,
    hasReceipt: false,
    receiptPending: false,
    status: 'pending',
    recurringId: 'r1',
    dueDate: '2026-09-05',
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

function recurring(id: string, overrides: Partial<Recurring>): Recurring {
  return {
    id,
    title: id,
    amountCents: 1000,
    amountType: 'fixed',
    categoryId: 'casa',
    subcategoryId: null,
    note: '',
    frequency: { type: 'monthly', dayOfMonth: 1 },
    startDate: '2026-01-01',
    endDate: null,
    active: true,
    generatedThrough: '2026-09-01',
    carId: null,
    createdBy: 'anna',
    createdAt: null,
    updatedBy: 'anna',
    updatedAt: null,
    pendingSync: false,
    ...overrides,
  }
}

describe('toConfirm', () => {
  it('shows due and postponed-to-today occurrences, oldest first', () => {
    const list = toConfirm(
      [
        occurrence('late', { dueDate: '2026-08-20', date: '2026-08-20' }),
        occurrence('today', { dueDate: '2026-09-26', date: '2026-09-26' }),
        occurrence('postponedAway', { dueDate: '2026-09-01', postponedTo: '2026-09-30' }),
        occurrence('postponedBack', { dueDate: '2026-08-01', postponedTo: '2026-09-26' }),
        occurrence('future', { dueDate: '2026-09-27', date: '2026-09-27' }),
        occurrence('done', { status: 'confirmed' }),
      ],
      '2026-09-26',
    )
    expect(list.map((e) => e.id)).toEqual(['late', 'postponedBack', 'today'])
  })
})

describe('upcoming', () => {
  it('lists the next 7 days of active recurring expenses, today included', () => {
    const list = upcoming(
      [
        recurring('mutuo', { frequency: { type: 'monthly', dayOfMonth: 26 } }),
        recurring('netflix', { frequency: { type: 'monthly', dayOfMonth: 2 } }),
        recurring('paused', { frequency: { type: 'monthly', dayOfMonth: 28 }, active: false }),
        recurring('far', { frequency: { type: 'monthly', dayOfMonth: 4 } }),
      ],
      '2026-09-26',
      7,
    )
    expect(list.map((u) => [u.date, u.recurring.id])).toEqual([
      ['2026-09-26', 'mutuo'],
      ['2026-10-02', 'netflix'],
    ])
  })
})

describe('describeFrequency', () => {
  it('describes every kind of frequency in Italian', () => {
    expect(describeFrequency({ type: 'monthly', dayOfMonth: 5 }, '2026-01-01')).toBe('Ogni mese, il 5')
    expect(describeFrequency({ type: 'bimonthly', dayOfMonth: 5 }, '2026-01-01')).toBe('Ogni 2 mesi, il 5')
    expect(describeFrequency({ type: 'semiannual', dayOfMonth: 1 }, '2026-01-01')).toBe('Ogni 6 mesi, il 1')
    expect(describeFrequency({ type: 'yearly', dayOfMonth: 15 }, '2026-03-01')).toBe('Ogni anno, il 15 marzo')
    expect(describeFrequency({ type: 'specificMonths', dayOfMonth: 31, months: [1, 3, 11] }, '2026-01-01')).toBe(
      'Gen, mar, nov, il 31',
    )
  })
})

describe('generationMessage', () => {
  it('uses singular and plural forms', () => {
    expect(generationMessage({ confirmed: 0, pending: 0 })).toBeNull()
    expect(generationMessage({ confirmed: 1, pending: 0 })).toBe('Ho registrato 1 spesa ricorrente.')
    expect(generationMessage({ confirmed: 2, pending: 3 })).toBe(
      'Ho registrato 2 spese ricorrenti. Ci sono 3 spese da confermare.',
    )
  })
})
