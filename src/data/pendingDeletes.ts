import { useSyncExternalStore } from 'react'
import { deleteExpense } from './expenses'
import { emitExpenseEvent } from './events'
import type { Expense } from './types'

/**
 * Deleting with "Annulla": the expense disappears from every list at once,
 * but the real delete waits UNDO_MS. A restore could not simply recreate the
 * document (the rules pin createdBy/createdAt to whoever creates it), so the
 * write is delayed instead. Leaving the app commits right away.
 */
export const UNDO_MS = 6000

interface Pending {
  expense: Expense
  timer: ReturnType<typeof setTimeout>
  onRejected: (error: unknown) => void
}

const pending = new Map<string, Pending>()
let snapshot: ReadonlySet<string> = new Set()
const listeners = new Set<() => void>()

function changed() {
  snapshot = new Set(pending.keys())
  for (const listener of listeners) listener()
}

function commit(id: string) {
  const item = pending.get(id)
  if (!item) return
  clearTimeout(item.timer)
  pending.delete(id)
  changed()
  deleteExpense(item.expense).catch(item.onRejected)
}

/** Hides the expense now and deletes it after UNDO_MS; returns the undo. */
export function deleteWithUndo(expense: Expense, onRejected: (error: unknown) => void): () => void {
  commit(expense.id)
  pending.set(expense.id, { expense, onRejected, timer: setTimeout(() => commit(expense.id), UNDO_MS) })
  changed()
  emitExpenseEvent({ type: 'deleted', id: expense.id })
  return () => {
    const item = pending.get(expense.id)
    if (!item) return
    clearTimeout(item.timer)
    pending.delete(expense.id)
    changed()
    emitExpenseEvent({ type: 'saved', expense: item.expense })
  }
}

function commitAll() {
  for (const id of [...pending.keys()]) commit(id)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', commitAll)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') commitAll()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Ids deleted a moment ago and still undoable: lists leave them out. */
export function useHiddenExpenseIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, () => snapshot)
}
