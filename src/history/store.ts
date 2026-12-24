import {
  getCountFromServer,
  getDocFromServer,
  getDocsFromCache,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  startAfter,
  Timestamp,
  waitForPendingWrites,
  where,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore'
import { createStore, getMany, setMany, type UseStore } from 'idb-keyval'
import { useEffect, useSyncExternalStore } from 'react'
import { toExpense } from '../data/convert'
import { onExpenseEvent } from '../data/events'
import { expenseRef, expensesCol, householdId } from '../data/refs'
import type { Expense } from '../data/types'
import { db } from '../firebase/app'
import type { Ymd } from '../lib/dates'
import { drop, emptyHistory, put, syncHistory, type History, type HistorySource, type Rows } from './history'

/** Raise it when Expense changes shape: every phone downloads its history again. */
const FORMAT = 1
/** Edits of the other phone to old expenses show up at the next look after this. */
const SYNC_EVERY_MS = 2 * 60 * 1000

// ---- server ------------------------------------------------------------------------

function rows(snap: QuerySnapshot): Rows {
  const result: Rows = { expenses: [], unreadable: [] }
  for (const d of snap.docs) {
    const expense = toExpense(d)
    if (expense) result.expenses.push(expense)
    else result.unreadable.push({ id: d.id, date: String(d.get('date') ?? '') })
  }
  return result
}

function between(from: Ymd | null, to: Ymd | null): QueryConstraint[] {
  return [...(from ? [where('date', '>=', from)] : []), ...(to ? [where('date', '<=', to)] : [])]
}

const server: HistorySource = {
  async newestChange() {
    const snap = await getDocsFromServer(query(expensesCol(), orderBy('updatedAt', 'desc'), limit(1)))
    const stamp = snap.docs[0]?.get('updatedAt') as Timestamp | null | undefined
    return stamp ? stamp.toMillis() : null
  },
  async page(until, size, next) {
    const after = next ? [startAfter(next as QueryDocumentSnapshot)] : []
    const snap = await getDocsFromServer(
      query(expensesCol(), ...between(null, until), orderBy('date', 'desc'), ...after, limit(size)),
    )
    return { ...rows(snap), next: snap.size === size ? snap.docs[snap.size - 1] : null }
  },
  async changedSince(ms) {
    return rows(await getDocsFromServer(query(expensesCol(), where('updatedAt', '>', Timestamp.fromMillis(ms)))))
  },
  async count(from, to) {
    return (await getCountFromServer(query(expensesCol(), ...between(from, to)))).data().count
  },
  async range(from, to) {
    return rows(await getDocsFromServer(query(expensesCol(), ...between(from, to))))
  },
  async one(id) {
    const snap = await getDocFromServer(expenseRef(id))
    return snap.exists() ? toExpense(snap) : null
  },
}

// ---- this phone ----------------------------------------------------------------------

interface SavedHead {
  format: number
  years: string[]
  unreadable: [string, Ymd][]
  mark: number | null
  markSeenAt: number
  settled: boolean
  complete: boolean
  loadedFrom: Ymd | null
  resetAt: number
}

let store: UseStore | null = null
const idb = () => (store ??= createStore('sossoldi-history', 'expenses'))

async function readSaved(house: string): Promise<History | null> {
  const [head] = await getMany<SavedHead | undefined>([house], idb())
  if (!head || head.format !== FORMAT) return null
  const years = await getMany<Expense[] | undefined>(
    head.years.map((y) => `${house}/${y}`),
    idb(),
  )
  // A year that can't be read back: better to start over than to miss it.
  if (years.some((list) => list === undefined)) return null
  const byId = new Map<string, Expense>()
  for (const list of years) for (const e of list ?? []) byId.set(e.id, e)
  const { unreadable, mark, markSeenAt, settled, complete, loadedFrom, resetAt } = head
  return { byId, unreadable: new Map(unreadable), mark, markSeenAt, settled, complete, loadedFrom, resetAt }
}

/** One write for the head and the changed years: they never disagree. */
async function save(house: string, history: History, changed: ReadonlySet<string>): Promise<void> {
  const byYear = new Map<string, Expense[]>()
  for (const e of history.byId.values()) {
    const year = e.date.slice(0, 4)
    byYear.set(year, [...(byYear.get(year) ?? []), e])
  }
  const head: SavedHead = {
    format: FORMAT,
    years: [...byYear.keys()],
    unreadable: [...history.unreadable],
    mark: history.mark,
    markSeenAt: history.markSeenAt,
    settled: history.settled,
    complete: history.complete,
    loadedFrom: history.loadedFrom,
    resetAt: history.resetAt,
  }
  const entries = [...changed].map((y) => [`${house}/${y}`, byYear.get(y) ?? []] as [string, Expense[]])
  await setMany([[house, head], ...entries], idb())
}

// ---- state ---------------------------------------------------------------------------

export interface HistorySnapshot {
  /** Any order, any status, the recent ones too. */
  expenses: readonly Expense[]
  /** Everything is here: true also offline, once downloaded. */
  complete: boolean
  /** While downloading: complete from this date on (null = nothing yet). */
  loadedFrom: Ymd | null
  /** The last attempt to complete it failed (network, quota). */
  failed: boolean
}

const NOTHING: HistorySnapshot = { expenses: [], complete: false, loadedFrom: null, failed: false }

let house: string | null = null
let history: History | null = null
let opening: Promise<void> | null = null
let syncing: Promise<void> | null = null
let syncedAt = 0
let failed = false
let snapshot = NOTHING
const listeners = new Set<() => void>()

let unsaved = new Set<string>()
let headChanged = false
let saveTimer: ReturnType<typeof setTimeout> | undefined

function flush() {
  clearTimeout(saveTimer)
  saveTimer = undefined
  if (!history || !house || !headChanged) return
  const years = unsaved
  unsaved = new Set()
  headChanged = false
  // Not saved (private window, no space): it still works until the app closes.
  save(house, history, years).catch((error: unknown) => console.warn('History not saved', error))
}

function changed(years: ReadonlySet<string> = new Set()) {
  if (!history) return
  for (const y of years) unsaved.add(y)
  headChanged = true
  saveTimer ??= setTimeout(flush, 1000)
  const { complete, loadedFrom } = history
  snapshot = {
    expenses: years.size > 0 || snapshot === NOTHING ? [...history.byId.values()] : snapshot.expenses,
    complete,
    loadedFrom,
    failed,
  }
  for (const listener of listeners) listener()
}

function setFailed(value: boolean) {
  if (failed === value) return
  failed = value
  snapshot = { ...snapshot, failed }
  for (const listener of listeners) listener()
}

/** Loads what this phone has (once per house). */
function open(): Promise<void> {
  const current = householdId()
  if (house === current && opening) return opening
  house = current
  history = null
  snapshot = NOTHING
  syncedAt = 0
  opening = readSaved(current)
    .catch((error: unknown) => {
      console.warn('History not readable', error)
      return null
    })
    .then((saved) => {
      if (house !== current) return
      history = saved ?? emptyHistory()
      changed()
    })
  return opening
}

/** Resolves when this phone's writes reached the server; false if it takes too long. */
export async function writesSettled(ms = 15_000): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<boolean>((resolve) => (timer = setTimeout(() => resolve(false), ms)))
  const settled = waitForPendingWrites(db).then(() => true)
  return Promise.race([settled, late]).finally(() => clearTimeout(timer))
}

async function sync(): Promise<void> {
  await open()
  const target = history
  if (!target) return
  if (!navigator.onLine) {
    if (target.complete) return
    await borrowCache(target)
    setFailed(true)
    return
  }
  if (Date.now() - syncedAt < SYNC_EVERY_MS) return
  try {
    if (!(await writesSettled())) throw new Error('Writes still pending')
    await syncHistory(target, server, (years) => history === target && changed(years))
    if (history !== target) return
    syncedAt = Date.now()
    changed()
    setFailed(false)
  } catch (error) {
    console.warn('History not updated', error)
    if (!target.complete) await borrowCache(target)
    setFailed(true)
  }
}

/** Never completed and no network: show at least what Firestore's own cache has. */
async function borrowCache(target: History): Promise<void> {
  try {
    const cached = rows(await getDocsFromCache(expensesCol()))
    if (history !== target || target.complete) return
    const known = new Map([...cached.expenses, ...target.byId.values()].map((e) => [e.id, e]))
    snapshot = { ...snapshot, expenses: [...known.values()] }
    for (const listener of listeners) listener()
  } catch (error) {
    console.warn('No cached expenses', error)
  }
}

/** Asks for the history: loads it and, at most every two minutes, updates it. */
export function requestHistory(): void {
  syncing ??= sync().finally(() => {
    syncing = null
  })
}

export interface HistoryInfo {
  count: number
  complete: boolean
  /** When it last agreed with the server, since the app was opened (ms; 0 = not yet). */
  syncedAt: number
}

/** For Altro › Stato: what this phone keeps of the past expenses. */
export async function historyInfo(): Promise<HistoryInfo> {
  await open()
  return { count: history?.byId.size ?? 0, complete: history?.complete ?? false, syncedAt }
}

/** Starts over: everything is downloaded again. Fails without the network. */
export async function downloadHistoryAgain(): Promise<number> {
  if (!navigator.onLine) throw new Error('Offline')
  await open()
  await syncing
  const fresh = emptyHistory(history?.resetAt)
  history = fresh
  syncedAt = 0
  changed()
  requestHistory()
  await syncing
  if (history !== fresh || !fresh.complete) throw new Error('History not complete')
  return fresh.byId.size
}

/** After writes that change many expenses on the server (import, restore, categories). */
export function historyIsStale(): void {
  syncedAt = 0
  if (listeners.size > 0) requestHistory()
}

/** Reads one expense again: after a refused write the local copy is wrong. */
export async function refreshExpense(id: string): Promise<void> {
  if (!history) return
  const target = history
  const real = await server.one(id)
  if (history === target) changed(real ? put(target, { expenses: [real], unreadable: [] }) : drop(target, id))
}

// This phone's own edits, right away.
onExpenseEvent((event) => {
  if (event.type === 'saved') {
    if (history) changed(put(history, { expenses: [event.expense], unreadable: [] }))
    return
  }
  // A deletion leaves no trace on the server: note it even if nobody looked at the history yet.
  void open().then(() => history && changed(drop(history, event.id)))
})

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => listeners.size > 0 && requestHistory())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
    else if (listeners.size > 0) requestHistory()
  })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

const idle = () => () => undefined

/** The history, asked for only when needed: a screen on recent months costs nothing. */
export function useHistory(needed = true): HistorySnapshot {
  useEffect(() => {
    if (needed) requestHistory()
  }, [needed])
  return useSyncExternalStore(needed ? subscribe : idle, () => (needed ? snapshot : NOTHING))
}
