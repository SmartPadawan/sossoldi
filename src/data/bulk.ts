import { serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase/app'
import { track } from '../outbox/track'
import { emitExpenseEvent } from './events'
import { expenseRef } from './refs'
import type { Expense } from './types'

/** What the selection in Movimenti can change on many expenses at once. */
export type BulkChange =
  | { categoryId: string; subcategoryId: string | null }
  | { eventId: string | null }
  | { carId: string | null }

/** Firestore allows 500 writes per batch. */
const BATCH_SIZE = 400

/**
 * Applies the same change to many expenses. Like single edits it doesn't wait
 * for the server: the cache (and the lists) update at once, also offline.
 */
export function updateExpenses(expenses: Expense[], change: BulkChange, uid: string): Promise<void> {
  const commits: Promise<void>[] = []
  for (let i = 0; i < expenses.length; i += BATCH_SIZE) {
    const batch = writeBatch(db)
    for (const expense of expenses.slice(i, i + BATCH_SIZE)) {
      batch.update(expenseRef(expense.id), { ...change, updatedBy: uid, updatedAt: serverTimestamp() })
    }
    const part = expenses.slice(i, i + BATCH_SIZE)
    commits.push(
      track({ kind: 'expenses', action: 'update', id: part[0].id, count: part.length, fields: change }, batch.commit()),
    )
  }
  const now = new Date()
  for (const expense of expenses) {
    emitExpenseEvent({
      type: 'saved',
      expense: { ...expense, ...change, updatedBy: uid, updatedAt: now, pendingSync: true },
    })
  }
  return Promise.all(commits).then(() => undefined)
}
