import { useSyncExternalStore } from 'react'
import { safeLocalStorage } from '../budget/budget'
import type { Expense } from '../data/types'

/**
 * "New since your last visit": the moment this phone last left the app is
 * kept in localStorage. What the other person added after it is new; it stops
 * being new the next time the app is left. Nothing is new on the first run.
 */
const KEY = 'sossoldi:last-visit'

function read(): number | null {
  const value = Number(safeLocalStorage()?.getItem(KEY))
  return Number.isFinite(value) && value > 0 ? value : null
}

let previous = typeof window === 'undefined' ? null : read()
const listeners = new Set<() => void>()

if (typeof window !== 'undefined') {
  const leave = () => {
    try {
      safeLocalStorage()?.setItem(KEY, String(Date.now()))
    } catch {
      // Storage blocked: nothing is ever marked as new.
    }
  }
  window.addEventListener('pagehide', leave)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      leave()
    } else {
      previous = read()
      for (const listener of listeners) listener()
    }
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** When this phone last left the app (null: first run). */
export function useLastVisit(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => previous,
    () => null,
  )
}

/** Added by someone else after my last visit. */
export function isNewForMe(expense: Expense, myUid: string, lastVisit: number | null): boolean {
  return (
    lastVisit !== null &&
    expense.createdBy !== myUid &&
    expense.createdAt !== null &&
    !expense.pendingSync &&
    expense.createdAt.getTime() > lastVisit
  )
}
