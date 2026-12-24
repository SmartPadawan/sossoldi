import { getDocFromServer } from 'firebase/firestore'
import { useSyncExternalStore } from 'react'
import { safeLocalStorage } from '../budget/budget'
import { toExpense } from '../data/convert'
import { onExpenseEvent } from '../data/events'
import { expenseRef, householdId } from '../data/refs'
import type { Expense } from '../data/types'
import { refreshExpense, writesSettled } from '../history/store'
import { checkWrites, leftOver } from './track'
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
  type OutboxEntry,
} from './outbox'

let house: string | null = null
let outbox: Outbox = {}
let shown: OutboxEntry[] = []
/** Saves of this session: their promise tells how they end. */
const mine = new Set<string>()
const listeners = new Set<() => void>()

function load(): Outbox {
  const current = householdId()
  if (house !== current) {
    house = current
    outbox = readOutbox(safeLocalStorage(), current)
    shown = refusedEntries(outbox)
  }
  return outbox
}

function set(next: Outbox) {
  if (next === outbox || !house) return
  outbox = next
  writeOutbox(safeLocalStorage(), house, outbox)
  shown = refusedEntries(outbox)
  for (const listener of listeners) listener()
}

/** Called when an entry ends or is refused (also by the photo queue). */
export function onOutboxChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Follows a save until the server answers. `write` is the pending Firestore
 * write; `previous` the expense before the edit (null = new).
 */
export function follow(expense: Expense, previous: Expense | null, write: Promise<void>): void {
  const { id } = expense
  const token = Math.random().toString(36).slice(2)
  mine.add(token)
  set(noted(load(), expense, previous, token))
  write.then(
    () => set(confirmed(load(), id, token)),
    () => {
      set(refused(load(), id, token))
      refreshExpense(id).catch((error: unknown) => console.warn('Refused expense not read again', error))
    },
  )
}

export function forget(id: string): void {
  set(forgotten(load(), id))
}

/** Its photo must wait: the expense isn't on the server (yet, or at all). */
export function isUnsettled(id: string): boolean {
  const entry = load()[id]
  return entry !== undefined && (entry.status === 'refused' || !mine.has(entry.token))
}

let checking = false

/** At start and back online: did the saves left over from last time arrive? The other writes too. */
export async function checkOutbox(uid: string): Promise<void> {
  const left = Object.values(load()).filter((e) => e.status === 'sending' && !mine.has(e.token))
  if ((left.length === 0 && leftOver().length === 0) || checking || !navigator.onLine) return
  checking = true
  try {
    // Firestore is sending them again right now: wait for the answers.
    if (!(await writesSettled(60_000))) return
    for (const entry of left) {
      const { id } = entry.expense
      const snap = await getDocFromServer(expenseRef(id))
      const ok = arrived(entry, snap.exists() ? toExpense(snap) : null, uid)
      set(ok ? confirmed(load(), id, entry.token) : refused(load(), id, entry.token))
      if (!ok) await refreshExpense(id)
    }
    await checkWrites()
  } catch (error) {
    console.warn('Outbox not checked, will retry', error)
  } finally {
    checking = false
  }
}

onExpenseEvent((event) => {
  if (event.type === 'deleted') forget(event.id)
})

/** Saves the server hasn't answered yet. */
export function savesWaiting(): number {
  return Object.values(load()).filter((e) => e.status === 'sending').length
}

export function refusedCount(): number {
  return refusedEntries(load()).length
}

/** Saves the server refused, to show in Home. */
export function useRefused(): OutboxEntry[] {
  return useSyncExternalStore(onOutboxChange, () => {
    load()
    return shown
  })
}
