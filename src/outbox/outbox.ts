import type { Expense } from '../data/types'

/**
 * Expenses saved on this phone that the server hasn't confirmed yet.
 *
 * Firestore keeps offline writes and sends them later, but if the server
 * refuses one after the app was closed, it silently disappears: nobody is
 * left to be told. So every save is written down here first (localStorage:
 * it survives closing the app right away) and crossed out when confirmed;
 * what is left at the next start gets checked (see settle.ts).
 *
 * Pure: storage is passed in.
 */

export interface OutboxEntry {
  kind: 'create' | 'update'
  /** What the expense should be. */
  expense: Expense
  /** Server time (ms) of the version it was changed from; null when unknown or new. */
  base: number | null
  /** 'sending' until the server answers. */
  status: 'sending' | 'refused'
  /** The write it belongs to: a later save of the same expense replaces it. */
  token: string
}

export type Outbox = Readonly<Record<string, OutboxEntry>>

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export const outboxKey = (house: string) => `sossoldi:outbox:${house}`

export function readOutbox(store: Store | null, house: string): Outbox {
  try {
    const entries = JSON.parse(store?.getItem(outboxKey(house)) ?? '{}') as Record<string, OutboxEntry>
    for (const entry of Object.values(entries)) {
      const { createdAt, updatedAt } = entry.expense
      entry.expense.createdAt = createdAt ? new Date(createdAt) : null
      entry.expense.updatedAt = updatedAt ? new Date(updatedAt) : null
    }
    return entries
  } catch {
    return {}
  }
}

export function writeOutbox(store: Store | null, house: string, outbox: Outbox): void {
  try {
    if (Object.keys(outbox).length === 0) store?.removeItem(outboxKey(house))
    else store?.setItem(outboxKey(house), JSON.stringify(outbox))
  } catch (error) {
    console.warn('Outbox not saved', error)
  }
}

/** Notes a save. `previous` is the expense before the edit (null = new). */
export function noted(outbox: Outbox, expense: Expense, previous: Expense | null, token: string): Outbox {
  const waiting = outbox[expense.id]
  // Edited again before the first save was confirmed: still the same news for the server.
  const kind = waiting?.kind ?? (previous ? 'update' : 'create')
  const known = previous && !previous.pendingSync ? (previous.updatedAt?.getTime() ?? null) : null
  return { ...outbox, [expense.id]: { kind, expense, base: waiting ? waiting.base : known, status: 'sending', token } }
}

function without(outbox: Outbox, id: string): Outbox {
  return Object.fromEntries(Object.entries(outbox).filter(([key]) => key !== id))
}

/** The server took it. A later save of the same expense may still be waiting. */
export function confirmed(outbox: Outbox, id: string, token: string): Outbox {
  const entry = outbox[id]
  if (!entry) return outbox
  if (entry.token === token) return without(outbox, id)
  return entry.kind === 'create' ? { ...outbox, [id]: { ...entry, kind: 'update' } } : outbox
}

export function refused(outbox: Outbox, id: string, token: string): Outbox {
  const entry = outbox[id]
  return entry?.token === token ? { ...outbox, [id]: { ...entry, status: 'refused' } } : outbox
}

/** Given up, saved again under another id, or the expense was deleted. */
export function forgotten(outbox: Outbox, id: string): Outbox {
  return outbox[id] ? without(outbox, id) : outbox
}

/** What the form writes: enough to tell whether a save got there. */
const FIELDS = [
  'title',
  'amountCents',
  'date',
  'categoryId',
  'subcategoryId',
  'note',
  'eventId',
  'deductible',
  'warrantyUntil',
  'carId',
  'odometerKm',
  'carDeadline',
  'status',
] as const satisfies readonly (keyof Expense)[]

function sameContent(a: Expense, b: Expense): boolean {
  return FIELDS.every((field) => a[field] === b[field]) && JSON.stringify(a.refuel) === JSON.stringify(b.refuel)
}

/**
 * Whether a save left over from another time reached the server, given what
 * the server has now (null = no such expense).
 */
export function arrived(entry: OutboxEntry, server: Expense | null, uid: string): boolean {
  if (!server) return false
  if (sameContent(entry.expense, server)) return true
  // Different: did somebody change it after this save, or did it never arrive?
  const stamp = server.updatedAt?.getTime() ?? 0
  if (entry.base !== null) return stamp > entry.base
  return server.updatedBy !== uid
}

/** Refused ones, to show. */
export function refusedEntries(outbox: Outbox): OutboxEntry[] {
  return Object.values(outbox)
    .filter((e) => e.status === 'refused')
    .sort((a, b) => b.expense.date.localeCompare(a.expense.date))
}
