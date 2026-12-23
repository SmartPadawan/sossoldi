import { getDocsFromServer, query, runTransaction, serverTimestamp, where } from 'firebase/firestore'
import { toRecurring } from '../data/convert'
import { emitExpenseEvent } from '../data/events'
import { expenseRef, recurringCol, recurringRef } from '../data/refs'
import type { Expense, Recurring } from '../data/types'
import { db } from '../firebase/app'
import type { Ymd } from '../lib/dates'
import { occurrenceId, occurrencesBetween } from './schedule'

/**
 * Creates the occurrences of recurring expenses due up to today.
 *
 * One transaction per recurring expense: it re-reads the recurring doc and
 * every candidate occurrence (deterministic id rec_{id}_{YYYYMMDD}), creates
 * only the missing ones and moves generatedThrough forward. If the other
 * phone does the same at the same time, one transaction retries and finds the
 * occurrences already there: no duplicates, and an occurrence already
 * confirmed, postponed or skipped is never overwritten. Needs the network.
 */

/** Occurrences per transaction (Firestore allows 500 writes). */
const CHUNK = 100

export interface GenerationResult {
  confirmed: number
  pending: number
}

function occurrenceDoc(rec: Recurring, dueDate: string, uid: string) {
  return {
    title: rec.title,
    amountCents: rec.amountCents,
    date: dueDate,
    categoryId: rec.categoryId,
    subcategoryId: rec.subcategoryId,
    note: rec.note,
    carId: rec.carId,
    receipt: null,
    receiptPending: false,
    // Fixed amounts are real expenses right away; variable ones wait for the bill.
    status: rec.amountType === 'fixed' ? ('confirmed' as const) : ('pending' as const),
    recurringId: rec.id,
    dueDate,
    postponedTo: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  }
}

function toLocalExpense(id: string, data: ReturnType<typeof occurrenceDoc>): Expense {
  const now = new Date()
  return {
    ...data,
    id,
    eventId: null,
    deductible: null,
    warrantyUntil: null,
    importRef: null,
    odometerKm: null,
    refuel: null,
    carDeadline: null,
    receipt: null,
    hasReceipt: false,
    createdAt: now,
    updatedAt: now,
    pendingSync: false,
  }
}

/** Attempts per round when the other phone wins the race. */
const ATTEMPTS = 3

/**
 * When both phones commit at the same time, the loser's commit is checked
 * by the security rules against the winner's documents (its "create" became
 * an overwrite) and is refused before Firestore can abort and retry it.
 * Running the transaction again reads the winner's work and writes nothing.
 */
async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run()
    } catch (error) {
      const code = (error as { code?: string }).code
      const retriable = code === 'permission-denied' || code === 'aborted' || code === 'failed-precondition'
      if (!retriable || attempt >= ATTEMPTS) throw error
    }
  }
}

interface Round {
  done: boolean
  created: Expense[]
}

/** One transaction: up to CHUNK missing occurrences of one recurring expense. */
function generateRound(recurringId: string, uid: string, today: Ymd): Promise<Round> {
  // The callback may run more than once: only its last result counts.
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(recurringRef(recurringId))
    const rec = snap.exists() ? toRecurring(snap) : null
    if (!rec || !rec.active) return { done: true, created: [] }
    const dates = occurrencesBetween(rec, rec.generatedThrough, today)
    if (dates.length === 0) return { done: true, created: [] }
    const chunk = dates.slice(0, CHUNK)
    const ids = chunk.map((date) => occurrenceId(rec.id, date))
    const existing = await Promise.all(ids.map((id) => tx.get(expenseRef(id))))
    const created: Expense[] = []
    chunk.forEach((date, i) => {
      if (existing[i].exists()) return
      const data = occurrenceDoc(rec, date, uid)
      tx.set(expenseRef(ids[i]), data)
      created.push(toLocalExpense(ids[i], data))
    })
    const done = chunk.length === dates.length
    tx.update(recurringRef(rec.id), { generatedThrough: done ? today : chunk[chunk.length - 1] })
    return { done, created }
  })
}

async function generateFor(recurringId: string, uid: string, today: Ymd): Promise<Expense[]> {
  const created: Expense[] = []
  for (;;) {
    const round = await withRetry(() => generateRound(recurringId, uid, today))
    created.push(...round.created)
    if (round.done) return created
  }
}

async function generateAll(uid: string, today: Ymd): Promise<GenerationResult> {
  const snap = await getDocsFromServer(query(recurringCol(), where('active', '==', true)))
  const result: GenerationResult = { confirmed: 0, pending: 0 }
  for (const d of snap.docs) {
    const rec = toRecurring(d)
    if (!rec || occurrencesBetween(rec, rec.generatedThrough, today).length === 0) continue
    try {
      const created = await generateFor(rec.id, uid, today)
      for (const expense of created) {
        result[expense.status === 'confirmed' ? 'confirmed' : 'pending'] += 1
        emitExpenseEvent({ type: 'saved', expense })
      }
    } catch (error) {
      // One broken recurring expense must not block the others.
      console.warn(`Could not generate occurrences of ${rec.id}`, error)
    }
  }
  return result
}

let queue: Promise<unknown> = Promise.resolve()

/** Runs one generation at a time (a new request waits for the running one). */
export function generateDueOccurrences(uid: string, today: Ymd): Promise<GenerationResult> {
  const run = queue.then(() => generateAll(uid, today))
  queue = run.catch(() => undefined)
  return run
}
