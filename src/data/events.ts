import type { Expense } from './types'

/** Local notifications about writes, so one-shot query results can be patched. */
export type ExpenseEvent = { type: 'saved'; expense: Expense } | { type: 'deleted'; id: string }

type Listener = (event: ExpenseEvent) => void
const listeners = new Set<Listener>()

export function onExpenseEvent(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function emitExpenseEvent(event: ExpenseEvent): void {
  for (const listener of listeners) listener(event)
}
