import { doc, getDocFromServer } from 'firebase/firestore'
import { useSyncExternalStore } from 'react'
import { safeLocalStorage } from '../budget/budget'
import { toJson } from '../data/json'
import { householdId, householdPath } from '../data/refs'
import { db } from '../firebase/app'
import { historyIsStale } from '../history/store'
import {
  readWrites,
  saveWrites,
  writeArrived,
  writeConfirmed,
  writeRefused,
  type Write,
  type WriteEntry,
  type WriteKind,
} from './writes'

const COLLECTIONS: Record<WriteKind, string> = {
  recurring: 'recurring',
  category: 'categories',
  car: 'cars',
  event: 'events',
  shortcut: 'shortcuts',
  balances: 'balances',
  importRule: 'importRules',
  expense: 'expenses',
  expenses: 'expenses',
  backup: 'settings',
}

let house: string | null = null
let entries: WriteEntry[] = []
let shown: WriteEntry[] = []
/** Writes of this session: their promise tells how they end. */
const mine = new Set<string>()
const listeners = new Set<() => void>()

function load(): WriteEntry[] {
  const current = householdId()
  if (house !== current) {
    house = current
    entries = readWrites(safeLocalStorage(), current)
    shown = entries.filter((e) => e.status === 'refused')
  }
  return entries
}

function set(next: WriteEntry[]) {
  if (!house) return
  entries = next
  saveWrites(safeLocalStorage(), house, entries)
  shown = entries.filter((e) => e.status === 'refused')
  for (const listener of listeners) listener()
}

function refuse(entry: WriteEntry) {
  set(writeRefused(load(), entry.token))
  // The lists of past months already show the change: read those expenses again.
  if (entry.kind === 'expense' || entry.kind === 'expenses') historyIsStale()
}

/** Follows a write until the server answers; gives back the same promise. */
export function track(write: Write, promise: Promise<void>): Promise<void> {
  const entry: WriteEntry = {
    ...write,
    ...(write.fields ? { fields: toJson(write.fields) as Record<string, unknown> } : {}),
    token: Math.random().toString(36).slice(2),
    at: Date.now(),
    status: 'sending',
  }
  mine.add(entry.token)
  set([...load(), entry])
  promise.then(
    () => set(writeConfirmed(load(), entry.token)),
    () => refuse(entry),
  )
  return promise
}

/** How the writes left over from last time ended. Call it when no write is on its way. */
export async function checkWrites(): Promise<void> {
  const left = leftOver()
  for (const entry of left) {
    const snap = await getDocFromServer(doc(db, householdPath(), COLLECTIONS[entry.kind], entry.id))
    const server = snap.exists() ? (toJson(snap.data()) as Record<string, unknown>) : null
    if (writeArrived(entry, server)) set(writeConfirmed(load(), entry.token))
    else refuse(entry)
  }
}

export function leftOver(): WriteEntry[] {
  return load().filter((e) => e.status === 'sending' && !mine.has(e.token))
}

/** "Ho capito". */
export function dismissWrite(token: string): void {
  set(load().filter((e) => e.token !== token))
}

export function writesWaiting(): number {
  return load().filter((e) => e.status === 'sending').length
}

export function refusedWritesCount(): number {
  return load().filter((e) => e.status === 'refused').length
}

export function onWritesChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Writes the server refused, to show in Home. */
export function useRefusedWrites(): WriteEntry[] {
  return useSyncExternalStore(onWritesChange, () => {
    load()
    return shown
  })
}
