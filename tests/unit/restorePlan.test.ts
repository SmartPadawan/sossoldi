import { describe, expect, it } from 'vitest'
import { NotABackupError, parseBackup, planRestore, type RestoreKind } from '../../src/data/restorePlan'

const stamps = { createdAt: '2026-09-01T10:00:00.000Z', updatedAt: '2026-09-01T10:00:00.000Z', updatedBy: 'anna' }

function expense(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: 'Pizza',
    amountCents: 2500,
    date: '2026-09-01',
    categoryId: 'tempo-libero',
    subcategoryId: null,
    note: '',
    receipt: null,
    receiptPending: false,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    createdBy: 'anna',
    ...stamps,
    ...overrides,
  }
}

const category = {
  id: 'salute',
  name: 'Salute',
  parentId: null,
  icon: 'Heartbeat',
  color: 'coral',
  order: 3,
  isSystem: false,
  animationKey: null,
  ...stamps,
}

function backup(rows: { expenses?: unknown[]; categories?: unknown[]; shortcuts?: unknown[]; balances?: unknown[]; cars?: unknown[]; importRules?: unknown[] }) {
  return JSON.stringify({
    app: 'sossoldi',
    version: 1,
    exportedAt: '2026-09-20T08:00:00.000Z',
    fromCache: false,
    categories: rows.categories ?? [],
    expenses: rows.expenses ?? [],
    recurring: [],
    members: [],
    events: [],
    ...(rows.shortcuts ? { shortcuts: rows.shortcuts } : {}),
    ...(rows.cars ? { cars: rows.cars } : {}),
    ...(rows.importRules ? { importRules: rows.importRules } : {}),
    ...(rows.balances ? { balances: rows.balances } : {}),
  })
}

function db(rows: Partial<Record<RestoreKind, Record<string, unknown>[]>> = {}) {
  const map = (list: Record<string, unknown>[] = []) =>
    new Map(list.map(({ id, ...data }) => [String(id), data as Record<string, unknown>]))
  return {
    categories: map(rows.categories),
    events: map(rows.events),
    cars: map(rows.cars),
    importRules: map(rows.importRules),
    recurring: map(rows.recurring),
    shortcuts: map(rows.shortcuts),
    balances: map(rows.balances),
    expenses: map(rows.expenses),
  }
}

describe('restore from backup', () => {
  it('refuses files that are not a So’ssoldi backup', () => {
    expect(() => parseBackup('ciao')).toThrow(NotABackupError)
    expect(() => parseBackup('{"app":"altro"}')).toThrow(NotABackupError)
  })

  it('recreates what is missing, fixes what changed, leaves the rest', () => {
    const file = parseBackup(
      backup({
        categories: [category],
        expenses: [
          expense('gone', { receiptPending: true }),
          expense('changed'),
          expense('same'),
          { id: 'broken', amountCents: -3 },
        ],
      }),
    )
    const plan = planRestore(
      file,
      db({
        categories: [{ ...category, updatedBy: 'marco' }],
        expenses: [
          expense('changed', { amountCents: 9999 }),
          // Other stamps and a pending photo are not differences.
          expense('same', { updatedBy: 'marco', updatedAt: '2026-09-10T00:00:00.000Z', receiptPending: true }),
          expense('added-later'),
        ],
      }),
      new Set(['anna', 'marco']),
      'marco',
    )
    expect(plan.invalid).toBe(1)
    expect(plan.unchanged).toBe(2)
    expect(plan.ops.map((op) => [op.id, op.type])).toEqual([
      ['gone', 'create'],
      ['changed', 'update'],
    ])
    const created = plan.ops[0].data
    expect(created).toMatchObject({ createdBy: 'anna', receiptPending: false, eventId: null, deductible: null })
    expect(created).not.toHaveProperty('createdAt')
    expect(created).not.toHaveProperty('updatedBy')
    const updated = plan.ops[1].data
    expect(updated.amountCents).toBe(2500)
    expect(updated).not.toHaveProperty('createdBy')
    expect(updated).not.toHaveProperty('receiptPending')
  })

  it('gives documents of a former member to whoever restores', () => {
    const file = parseBackup(backup({ expenses: [expense('old', { createdBy: 'someone-else' })] }))
    const plan = planRestore(file, db(), new Set(['anna', 'marco']), 'marco')
    expect(plan.ops[0].data.createdBy).toBe('marco')
  })

  it('keeps receipt dates as ISO strings for the writer', () => {
    const receipt = {
      path: 'households/casa/receipts/a.webp',
      width: 800,
      height: 600,
      sizeBytes: 1000,
      uploadedAt: '2026-09-01T10:05:00.000Z',
    }
    const file = parseBackup(backup({ expenses: [expense('r', { receipt })] }))
    const plan = planRestore(file, db(), new Set(['anna']), 'anna')
    expect(plan.ops[0].data.receipt).toEqual(receipt)
  })

  it('restores shortcuts, and reads older backups without them', () => {
    expect(parseBackup(backup({})).shortcuts).toEqual([])
    const shortcut = {
      id: 'caffe',
      title: 'Caffè',
      amountCents: null,
      categoryId: 'cibo',
      subcategoryId: null,
      note: '',
      order: 0,
      createdBy: 'anna',
      ...stamps,
    }
    const plan = planRestore(parseBackup(backup({ shortcuts: [shortcut] })), db(), new Set(['anna']), 'anna')
    expect(plan.ops).toHaveLength(1)
    expect(plan.ops[0]).toMatchObject({ kind: 'shortcuts', id: 'caffe', type: 'create' })
    expect(plan.ops[0].data).toMatchObject({ title: 'Caffè', amountCents: null, order: 0 })
    expect(plan.ops[0].data).not.toHaveProperty('createdAt')
  })

  it('restores the balances at 31 December, and skips a year that does not match its id', () => {
    const balances = (id: string, year: number) => ({
      id,
      year,
      accounts: [
        { name: 'Conto', amountCents: 1800000 },
        { name: 'Carta di credito', amountCents: -35050 },
      ],
      createdBy: 'anna',
      ...stamps,
    })
    const file = parseBackup(backup({ balances: [balances('2026', 2026), balances('2027', 2026)] }))
    expect(parseBackup(backup({})).balances).toEqual([])
    const plan = planRestore(file, db(), new Set(['anna']), 'anna')
    expect(plan.invalid).toBe(1)
    expect(plan.ops).toHaveLength(1)
    expect(plan.ops[0]).toMatchObject({ kind: 'balances', id: '2026', type: 'create' })
    expect(plan.ops[0].data).toMatchObject({ year: 2026, createdBy: 'anna' })
    expect(plan.ops[0].data).not.toHaveProperty('updatedAt')
  })

  it('brings back the import rules, from backups that have them', () => {
    const rule = { id: 'bar', key: 'bar', categoryId: 'alimentari', subcategoryId: null, title: 'Bar' }
    const stamps = { updatedBy: 'anna', updatedAt: '2026-09-10T00:00:00.000Z' }
    const file = parseBackup(backup({ importRules: [{ ...rule, ...stamps }, { id: 'x', key: 'x' }] }))
    const members = new Set(['anna'])
    const plan = planRestore(file, db(), members, 'anna')
    // No stamps, no author: the rules of the database refuse them.
    expect(plan.ops).toEqual([
      {
        kind: 'importRules',
        id: 'bar',
        type: 'create',
        data: { key: 'bar', categoryId: 'alimentari', subcategoryId: null, title: 'Bar' },
      },
    ])
    expect(plan.invalid).toBe(1)
    expect(planRestore(file, db({ importRules: [{ ...rule, updatedBy: 'marco' }] }), members, 'anna').unchanged).toBe(1)
    expect(parseBackup(backup({})).importRules).toEqual([])
  })
})
