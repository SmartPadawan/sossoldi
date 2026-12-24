import { doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase/app'
import type { Ymd } from '../lib/dates'
import { track } from '../outbox/track'
import { billsOf, estimateFrom } from '../recurring/estimate'
import { shiftDay, type Frequency } from '../recurring/schedule'
import { toExpense } from './convert'
import { emitExpenseEvent } from './events'
import { expenseRef, expensesCol, recurringCol, recurringRef } from './refs'
import { recurringInputSchema, type Expense, type Recurring, type RecurringInput } from './types'

/**
 * Recurring expenses. Like expenses, writes don't wait for the server (they
 * work offline); the promise only reports a rejection. Occurrences are created
 * by the generator (src/recurring/generate.ts), which needs to be online.
 */

/** "months" only exists for specificMonths (as in the spec). */
function frequencyDoc(frequency: Frequency): Frequency {
  return frequency.type === 'specificMonths'
    ? {
        type: frequency.type,
        dayOfMonth: frequency.dayOfMonth,
        months: [...new Set(frequency.months ?? [])].sort((a, b) => a - b),
      }
    : { type: frequency.type, dayOfMonth: frequency.dayOfMonth }
}

function inputDoc(input: RecurringInput) {
  const data = recurringInputSchema.parse(input)
  return { ...data, frequency: frequencyDoc(data.frequency) }
}

export function newRecurringId(): string {
  return doc(recurringCol()).id
}

export function createRecurring(id: string, input: RecurringInput, uid: string): Promise<void> {
  const data = inputDoc(input)
  const write = setDoc(recurringRef(id), {
    ...data,
    active: true,
    // A start date in the past fills in the due dates since then.
    generatedThrough: shiftDay(data.startDate, -1),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  return track({ kind: 'recurring', action: 'create', id, name: data.title }, write)
}

export function updateRecurring(existing: Recurring, input: RecurringInput, uid: string): Promise<void> {
  const data = inputDoc(input)
  // Start moved back: fill in the new earlier due dates too (the deterministic
  // ids keep the ones already there untouched).
  const beforeStart = shiftDay(data.startDate, -1)
  const generatedThrough = beforeStart < existing.generatedThrough ? beforeStart : existing.generatedThrough
  const write = updateDoc(recurringRef(existing.id), {
    ...data,
    generatedThrough,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  return track({ kind: 'recurring', action: 'update', id: existing.id, name: data.title, fields: data }, write)
}

/**
 * Pause or resume. On resume the paused period is not filled in: only due
 * dates from today on are created.
 */
export function setRecurringActive(existing: Recurring, active: boolean, uid: string, today: Ymd): Promise<void> {
  const yesterday = shiftDay(today, -1)
  const generatedThrough =
    active && existing.generatedThrough < yesterday ? yesterday : existing.generatedThrough
  const write = updateDoc(recurringRef(existing.id), {
    active,
    generatedThrough,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  return track({ kind: 'recurring', action: 'update', id: existing.id, name: existing.title, fields: { active } }, write)
}

/**
 * Deletes the recurring expense and its occurrences still to confirm.
 * Confirmed (and skipped) occurrences stay: they are real expenses.
 */
export function deleteRecurring(existing: Recurring, pendingOccurrences: Expense[]): Promise<void> {
  const batch = writeBatch(db)
  batch.delete(recurringRef(existing.id))
  const toDelete = pendingOccurrences.filter((e) => e.recurringId === existing.id && e.status === 'pending')
  for (const expense of toDelete) batch.delete(expenseRef(expense.id))
  const write = track({ kind: 'recurring', action: 'delete', id: existing.id, name: existing.title }, batch.commit())
  for (const expense of toDelete) emitExpenseEvent({ type: 'deleted', id: expense.id })
  return write
}

/** A bill just confirmed (or about to be): its occurrence and real amount. */
export interface ConfirmedBill {
  id: string
  date: string
  amountCents: number
}

export interface EstimateUpdate {
  /** New estimate of the recurring expense (cents). */
  estimate: number
  /** Its occurrences still "Da confermare", which take the new estimate. */
  pending: Expense[]
}

/**
 * "Stima automatica delle bollette": after confirming bills of a variable
 * recurring expense, its estimate becomes the average of the last 3 bills.
 * Reads its occurrences (and the expenses with its exact title); null when
 * nothing changes. Works from the cache when offline.
 */
export async function refreshedEstimate(rec: Recurring, confirmed: ConfirmedBill[]): Promise<EstimateUpdate | null> {
  if (rec.amountType !== 'variable' || confirmed.length === 0) return null
  const [byRecurring, byTitle] = await Promise.all([
    getDocs(query(expensesCol(), where('recurringId', '==', rec.id))),
    getDocs(query(expensesCol(), where('title', '==', rec.title))),
  ])
  const all = new Map<string, Expense>()
  for (const snap of [...byRecurring.docs, ...byTitle.docs]) {
    const e = toExpense(snap)
    if (e) all.set(e.id, e)
  }
  const done = new Map(confirmed.map((c) => [c.id, c]))
  const expenses = [...all.values()].map((e) => {
    const c = done.get(e.id)
    return c ? { ...e, ...c, status: 'confirmed' as const, recurringId: rec.id } : e
  })
  const estimate = estimateFrom(billsOf(rec, expenses))
  if (estimate === null || estimate === rec.amountCents) return null
  const pending = expenses.filter((e) => e.recurringId === rec.id && e.status === 'pending' && !done.has(e.id))
  return { estimate, pending }
}

/** Saves the new estimate on the recurring expense and on its pending occurrences. */
export function saveEstimate(rec: Recurring, update: EstimateUpdate, uid: string): Promise<void> {
  const stamps = { updatedBy: uid, updatedAt: serverTimestamp() }
  const batch = writeBatch(db)
  batch.update(recurringRef(rec.id), { amountCents: update.estimate, ...stamps })
  for (const e of update.pending) batch.update(expenseRef(e.id), { amountCents: update.estimate, ...stamps })
  const fields = { amountCents: update.estimate }
  return track({ kind: 'recurring', action: 'update', id: rec.id, name: rec.title, fields }, batch.commit())
}
