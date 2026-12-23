import { getDocFromServer } from 'firebase/firestore'
import { toExpense } from '../data/convert'
import { createExpense, updateExpense } from '../data/expenses'
import { expenseRef } from '../data/refs'
import { expenseInputSchema } from '../data/types'
import { getUploadJob } from '../receipts/queue'
import type { OutboxEntry } from './outbox'

/**
 * Saves a refused expense again, as it was: over what the server has now, or
 * as a new one when it isn't there. Needs the network (it reads first).
 */
export async function saveAgain(entry: OutboxEntry, uid: string): Promise<void> {
  const { id } = entry.expense
  const input = expenseInputSchema.parse(entry.expense)
  const receipt = (await getUploadJob(id)) ? ({ type: 'queued' } as const) : ({ type: 'keep' } as const)
  const snap = await getDocFromServer(expenseRef(id))
  const current = snap.exists() ? toExpense(snap) : null
  if (!current) return createExpense(id, input, uid, receipt)
  return updateExpense(current, input, uid, receipt, {
    confirm: current.status === 'pending' && entry.expense.status === 'confirmed',
  })
}
