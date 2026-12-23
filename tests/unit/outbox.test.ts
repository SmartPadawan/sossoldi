import { describe, expect, it } from 'vitest'
import type { Expense } from '../../src/data/types'
import {
  arrived,
  confirmed,
  forgotten,
  noted,
  readOutbox,
  refused,
  refusedEntries,
  writeOutbox,
  type Outbox,
} from '../../src/outbox/outbox'

const expense = (extra: Partial<Expense> = {}): Expense =>
  ({
    id: 'e1',
    title: 'Pizza',
    amountCents: 4250,
    date: '2026-12-20',
    categoryId: 'cibo',
    subcategoryId: null,
    note: '',
    eventId: null,
    deductible: null,
    warrantyUntil: null,
    carId: null,
    odometerKm: null,
    refuel: null,
    carDeadline: null,
    status: 'confirmed',
    createdAt: new Date(1000),
    updatedAt: new Date(1000),
    updatedBy: 'anna',
    pendingSync: false,
    ...extra,
  }) as Expense

const mine = expense({ pendingSync: true })

function memory() {
  const data = new Map<string, string>()
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

describe('outbox', () => {
  it('notes a save and crosses it out when the server confirms', () => {
    const outbox = noted({}, mine, null, 't1')
    expect(outbox.e1).toMatchObject({ kind: 'create', status: 'sending', base: null })
    expect(confirmed(outbox, 'e1', 't1')).toEqual({})
  })

  it('follows two saves of the same expense, whatever answer comes first', () => {
    const twice = noted(noted({}, mine, null, 't1'), { ...mine, title: 'Pizze' }, mine, 't2')
    expect(twice.e1).toMatchObject({ kind: 'create', token: 't2' })
    const first = confirmed(twice, 'e1', 't1')
    expect(first.e1).toMatchObject({ kind: 'update', status: 'sending' })
    expect(refused(first, 'e1', 't1').e1.status).toBe('sending')
    expect(confirmed(first, 'e1', 't2')).toEqual({})
    expect(refusedEntries(refused(first, 'e1', 't2'))).toHaveLength(1)
  })

  it('survives closing the app, dates included, and leaves nothing behind when empty', () => {
    const store = memory()
    const outbox: Outbox = refused(noted({}, mine, expense(), 't1'), 'e1', 't1')
    writeOutbox(store, 'casa', outbox)
    expect(readOutbox(store, 'casa')).toEqual(outbox)
    expect(readOutbox(store, 'amici')).toEqual({})
    writeOutbox(store, 'casa', forgotten(outbox, 'e1'))
    expect(store.data.size).toBe(0)
    store.setItem('sossoldi:outbox:casa', '{oops')
    expect(readOutbox(store, 'casa')).toEqual({})
    expect(readOutbox(null, 'casa')).toEqual({})
  })
})

describe('did a leftover save arrive?', () => {
  const created = noted({}, mine, null, 't').e1
  const edited = noted({}, { ...mine, amountCents: 5000 }, expense(), 't').e1

  it('a new expense: only if it is there', () => {
    expect(arrived(created, null, 'anna')).toBe(false)
    expect(arrived(created, expense(), 'anna')).toBe(true)
    // The other person already changed it: it had arrived.
    expect(arrived(created, expense({ amountCents: 1, updatedBy: 'marco' }), 'anna')).toBe(true)
  })

  it('an edit: if the server has it, or something newer', () => {
    expect(arrived(edited, expense({ amountCents: 5000, updatedAt: new Date(2000) }), 'anna')).toBe(true)
    expect(arrived(edited, expense({ amountCents: 7000, updatedAt: new Date(3000), updatedBy: 'marco' }), 'anna')).toBe(
      true,
    )
    // Still the version it started from: refused.
    expect(arrived(edited, expense(), 'anna')).toBe(false)
    // Deleted on the other phone while this one was offline.
    expect(arrived(edited, null, 'anna')).toBe(false)
  })
})
