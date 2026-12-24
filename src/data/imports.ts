import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/app'
import { historyIsStale } from '../history/store'
import type { ImportRule } from '../import/plan'
import { track } from '../outbox/track'
import { enqueueDelete } from '../receipts/queue'
import { chunkOperations } from './categoryHelpers'
import { toExpense } from './convert'
import { emitExpenseEvent } from './events'
import {
  expenseRef,
  expensesCol,
  importBatchesCol,
  importBatchRef,
  importRuleRef,
  importRulesCol,
  recurringRef,
} from './refs'
import type { Expense } from './types'

/**
 * Bank import (Altro › Importa estratti conto): the rules learned from past
 * choices, the expenses already in the period, the batch writes, and the
 * record of each import ("Import fatti") that lets it be undone.
 */

/** Document id of a rule: its shop key with dashes ("coil milano" → "coil-milano"). */
export function ruleId(key: string): string {
  return key.replace(/\s+/g, '-').slice(0, 100) || 'x'
}

export async function loadImportRules(): Promise<Map<string, ImportRule>> {
  const snap = await getDocs(importRulesCol())
  const rules = new Map<string, ImportRule>()
  for (const d of snap.docs) {
    const data = d.data()
    if (typeof data.key !== 'string' || typeof data.categoryId !== 'string') continue
    rules.set(data.key, {
      key: data.key,
      categoryId: data.categoryId,
      subcategoryId: typeof data.subcategoryId === 'string' ? data.subcategoryId : null,
      title: typeof data.title === 'string' ? data.title : data.key,
    })
  }
  return rules
}

function ruleDoc(rule: ImportRule, uid: string) {
  return {
    key: rule.key,
    categoryId: rule.categoryId,
    subcategoryId: rule.subcategoryId,
    title: rule.title.slice(0, 40),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }
}

/** Altro › Regole dell'import: another category (or title) for a shop. */
export function saveImportRule(rule: ImportRule, uid: string): Promise<void> {
  const batch = writeBatch(db)
  const id = ruleId(rule.key)
  batch.set(importRuleRef(id), ruleDoc(rule, uid))
  const fields = { categoryId: rule.categoryId, subcategoryId: rule.subcategoryId, title: rule.title.slice(0, 40) }
  // Also a new one: its fields tell more than its being there.
  return track({ kind: 'importRule', action: 'update', id, name: rule.title, fields }, batch.commit())
}

export function deleteImportRule(key: string): Promise<void> {
  const id = ruleId(key)
  return track({ kind: 'importRule', action: 'delete', id, name: key }, deleteDoc(importRuleRef(id)))
}

/** Every expense between two dates, from the server (the duplicate check must be complete). */
export async function expensesBetween(from: string, to: string): Promise<Expense[]> {
  const snap = await getDocsFromServer(query(expensesCol(), where('date', '>=', from), where('date', '<=', to)))
  return snap.docs.map(toExpense).filter((e): e is Expense => e !== null)
}

export interface ImportedExpense {
  ref: string
  owner: string
  title: string
  note: string
  amountCents: number
  date: string
  categoryId: string
  subcategoryId: string | null
}

type FieldValue = string | number | null

/**
 * A change the import makes to a document already there (a bill confirmed
 * with its real amount, an Amazon expense completed, a recurring amount
 * corrected): what it writes, and what it was, to put it back on undo.
 */
export interface ImportChange {
  kind: 'expense' | 'recurring'
  id: string
  before: Record<string, FieldValue>
  after: Record<string, FieldValue>
}

export interface ImportBatchInput {
  /** File names, to recognize the import later. */
  files: string[]
  expenses: ImportedExpense[]
  rules: ImportRule[]
  changes: ImportChange[]
}

function refOf(change: Pick<ImportChange, 'kind' | 'id'>) {
  return change.kind === 'expense' ? expenseRef(change.id) : recurringRef(change.id)
}

/**
 * Writes one import: first its record (so it can be undone even if the
 * writes stop halfway), then the new expenses (tagged with the record's id),
 * the learned rules and the changes, 400 per batch. Needs the network.
 */
export async function writeImport(input: ImportBatchInput, uid: string): Promise<string> {
  const record = doc(importBatchesCol())
  const first = writeBatch(db)
  first.set(record, {
    createdBy: uid,
    createdAt: serverTimestamp(),
    files: input.files.slice(0, 30).map((f) => f.slice(0, 200)),
    count: input.expenses.length,
    totalCents: input.expenses.reduce((sum, e) => sum + e.amountCents, 0),
    changes: input.changes.map(({ kind, id, before }) => ({ kind, id, before })),
  })
  await first.commit()

  type Op =
    | { kind: 'expense'; e: ImportedExpense }
    | { kind: 'rule'; r: ImportRule }
    | { kind: 'change'; c: ImportChange }
  const ops: Op[] = [
    ...input.expenses.map((e) => ({ kind: 'expense' as const, e })),
    ...input.rules.map((r) => ({ kind: 'rule' as const, r })),
    ...input.changes.map((c) => ({ kind: 'change' as const, c })),
  ]
  for (const chunk of chunkOperations(ops, 400)) {
    const batch = writeBatch(db)
    for (const op of chunk) {
      if (op.kind === 'rule') {
        batch.set(importRuleRef(ruleId(op.r.key)), ruleDoc(op.r, uid))
        continue
      }
      if (op.kind === 'change') {
        batch.update(refOf(op.c), { ...op.c.after, updatedBy: uid, updatedAt: serverTimestamp() })
        continue
      }
      const e = op.e
      batch.set(doc(expensesCol()), {
        title: e.title.slice(0, 40),
        amountCents: e.amountCents,
        date: e.date,
        categoryId: e.categoryId,
        subcategoryId: e.subcategoryId,
        note: e.note,
        receipt: null,
        receiptPending: false,
        status: 'confirmed',
        recurringId: null,
        dueDate: null,
        postponedTo: null,
        eventId: null,
        importRef: e.ref,
        importBatchId: record.id,
        // The person the account (or card) belongs to; the rules accept any member.
        createdBy: e.owner,
        createdAt: serverTimestamp(),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      })
    }
    await batch.commit()
  }
  historyIsStale()
  return record.id
}

/** An import, as listed in Altro › Import fatti. */
export interface ImportBatch {
  id: string
  createdBy: string
  createdAt: Date | null
  files: string[]
  count: number
  totalCents: number
  changes: Pick<ImportChange, 'kind' | 'id' | 'before'>[]
}

export async function loadImportBatches(max = 30): Promise<ImportBatch[]> {
  const snap = await getDocsFromServer(query(importBatchesCol(), orderBy('createdAt', 'desc'), limit(max)))
  return snap.docs.map((d) => {
    const data = d.data()
    const created = data.createdAt as { toDate?: () => Date } | null
    return {
      id: d.id,
      createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
      createdAt: created?.toDate ? created.toDate() : null,
      files: Array.isArray(data.files) ? data.files.filter((f): f is string => typeof f === 'string') : [],
      count: typeof data.count === 'number' ? data.count : 0,
      totalCents: typeof data.totalCents === 'number' ? data.totalCents : 0,
      changes: Array.isArray(data.changes) ? (data.changes as ImportBatch['changes']) : [],
    }
  })
}

export interface UndoResult {
  removed: number
  restored: number
}

/**
 * Undoes an import: deletes the expenses it created (even if edited since,
 * receipts included) and puts back what it changed on the expenses and
 * recurring expenses still there. The rules it learned stay. Needs the network.
 */
export async function undoImport(batchId: string, changes: ImportBatch['changes'], uid: string): Promise<UndoResult> {
  const snap = await getDocsFromServer(query(expensesCol(), where('importBatchId', '==', batchId)))
  const created = snap.docs.map(toExpense).filter((e): e is Expense => e !== null)
  // Deleted since the import: nothing to put back.
  const alive = (await Promise.all(changes.map(async (c) => ((await getDoc(refOf(c))).exists() ? c : null)))).filter(
    (c): c is ImportBatch['changes'][number] => c !== null,
  )

  type Op = { kind: 'delete'; e: Expense } | { kind: 'restore'; c: ImportBatch['changes'][number] }
  const ops: Op[] = [
    ...created.map((e) => ({ kind: 'delete' as const, e })),
    ...alive.map((c) => ({ kind: 'restore' as const, c })),
  ]
  for (const chunk of chunkOperations(ops, 400)) {
    const batch = writeBatch(db)
    for (const op of chunk) {
      if (op.kind === 'delete') batch.delete(expenseRef(op.e.id))
      else batch.update(refOf(op.c), { ...op.c.before, updatedBy: uid, updatedAt: serverTimestamp() })
    }
    await batch.commit()
  }
  for (const e of created) {
    if (e.receipt) enqueueDelete(e.receipt.path).catch((error: unknown) => console.warn('Receipt delete', error))
    emitExpenseEvent({ type: 'deleted', id: e.id })
  }
  await deleteDoc(importBatchRef(batchId))
  historyIsStale()
  return { removed: created.length, restored: alive.length }
}
