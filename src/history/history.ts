import type { Expense } from '../data/types'
import type { Ymd } from '../lib/dates'

/**
 * Every expense of the house, kept on this phone so that searches, charts
 * and lists of past months don't read them again from the server each time.
 *
 * - First time: everything is downloaded, newest first, in pages (resumable).
 * - Then only what changed since: every write stamps `updatedAt` with the
 *   server's time (the security rules require it).
 * - A deleted expense leaves nothing to find that way: comparing how many
 *   there are here and on the server (one read per 1000) tells, and only the
 *   months that differ are downloaded again.
 *
 * This file is pure: the server is behind HistorySource (see store.ts).
 */

/** Documents as read: the ones this version can't understand are only counted. */
export interface Rows {
  expenses: Expense[]
  unreadable: { id: string; date: Ymd }[]
}

export interface HistorySource {
  /** Server time (ms) of the latest change to any expense, null when there are none. */
  newestChange(): Promise<number | null>
  /** Expenses dated up to `until` (null = all), newest first; `next` continues from the last one. */
  page(until: Ymd | null, size: number, next: unknown): Promise<Rows & { next: unknown }>
  changedSince(ms: number): Promise<Rows>
  count(from: Ymd | null, to: Ymd | null): Promise<number>
  range(from: Ymd, to: Ymd): Promise<Rows>
  one(id: string): Promise<Expense | null>
}

export interface History {
  byId: Map<string, Expense>
  unreadable: Map<string, Ymd>
  /** Server time (ms) of the latest change known. */
  mark: number | null
  /** This phone's time (ms) when that mark was first seen. */
  markSeenAt: number
  /** Long enough ago that nothing stamped before the mark can still land. */
  settled: boolean
  /** False while the first download isn't finished: what is older than `loadedFrom` may be missing. */
  complete: boolean
  loadedFrom: Ymd | null
  /** When it last had to start over (ms), to do it rarely. */
  resetAt: number
}

export const PAGE_SIZE = 500
/** Stamps are taken a moment before the write lands: look back a little, until the mark is settled. */
export const OVERLAP_MS = 2 * 60 * 1000
const RESET_EVERY_MS = 7 * 24 * 60 * 60 * 1000

export function emptyHistory(resetAt = 0): History {
  return {
    byId: new Map(),
    unreadable: new Map(),
    mark: null,
    markSeenAt: 0,
    settled: false,
    complete: false,
    loadedFrom: null,
    resetAt,
  }
}

/** Tells the caller which years changed, to save only those. */
export type OnChange = (years: ReadonlySet<string>) => void

const yearOf = (date: Ymd) => date.slice(0, 4)

/** Adds or replaces; returns the years touched. */
export function put(history: History, rows: Rows): Set<string> {
  const years = new Set<string>()
  for (const e of rows.expenses) {
    const old = history.byId.get(e.id)
    if (old) years.add(yearOf(old.date))
    years.add(yearOf(e.date))
    history.byId.set(e.id, e)
    history.unreadable.delete(e.id)
  }
  for (const { id, date } of rows.unreadable) {
    const old = history.byId.get(id)
    if (old) years.add(yearOf(old.date))
    history.byId.delete(id)
    history.unreadable.set(id, date)
  }
  return years
}

export function drop(history: History, id: string): Set<string> {
  const old = history.byId.get(id)
  history.byId.delete(id)
  history.unreadable.delete(id)
  return new Set(old ? [yearOf(old.date)] : [])
}

function advanceMark(history: History, rows: Rows, now: number) {
  const before = history.mark
  for (const e of rows.expenses) {
    // A write still waiting has a provisional stamp from this phone's clock.
    if (e.pendingSync || !e.updatedAt) continue
    history.mark = Math.max(history.mark ?? 0, e.updatedAt.getTime())
  }
  if (history.mark !== before) {
    history.markSeenAt = now
    history.settled = false
  } else if (now - history.markSeenAt > OVERLAP_MS) {
    history.settled = true
  }
}

function countBetween(history: History, from: Ymd, to: Ymd): number {
  let n = 0
  for (const e of history.byId.values()) if (e.date >= from && e.date <= to) n += 1
  for (const date of history.unreadable.values()) if (date >= from && date <= to) n += 1
  return n
}

function replaceRange(history: History, from: Ymd, to: Ymd, rows: Rows): Set<string> {
  const years = new Set<string>()
  for (const [id, e] of history.byId) {
    if (e.date < from || e.date > to) continue
    history.byId.delete(id)
    years.add(yearOf(e.date))
  }
  for (const [id, date] of history.unreadable) if (date >= from && date <= to) history.unreadable.delete(id)
  for (const year of put(history, rows)) years.add(year)
  return years
}

async function download(history: History, source: HistorySource, onChange: OnChange): Promise<void> {
  // Taken before the first page: whatever changes meanwhile is found afterwards.
  if (history.mark === null) history.mark = (await source.newestChange()) ?? 0
  const until = history.loadedFrom
  let next: unknown = null
  do {
    const page = await source.page(until, PAGE_SIZE, next)
    const years = put(history, page)
    next = page.next
    const dates = [...page.expenses.map((e) => e.date), ...page.unreadable.map((u) => u.date)].sort()
    if (dates.length > 0) history.loadedFrom = dates[0]
    if (!next) {
      history.complete = true
      history.loadedFrom = null
    }
    onChange(years)
  } while (next)
}

const MONTHS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']

/** Downloads again the months where the number of expenses differs. */
async function repair(history: History, source: HistorySource, onChange: OnChange): Promise<void> {
  const years = [...new Set([...history.byId.values()].map((e) => yearOf(e.date)))]
  await Promise.all(
    years.map(async (year) => {
      const from = `${year}-01-01`
      const to = `${year}-12-31`
      if ((await source.count(from, to)) === countBetween(history, from, to)) return
      await Promise.all(
        MONTHS.map(async (month) => {
          const first = `${year}-${month}-01`
          // Dates are compared as text: 31 is the end of any month.
          const last = `${year}-${month}-31`
          if ((await source.count(first, last)) === countBetween(history, first, last)) return
          onChange(replaceRange(history, first, last, await source.range(first, last)))
        }),
      )
    }),
  )
}

/**
 * Brings the history up to date. The caller makes sure that no write of this
 * phone is still on its way (the counts would differ).
 */
export async function syncHistory(
  history: History,
  source: HistorySource,
  onChange: OnChange,
  now = Date.now(),
): Promise<void> {
  if (history.mark === null) history.markSeenAt = now
  if (!history.complete) await download(history, source, onChange)

  // Settled: strictly after (+1, the server's stamps are finer than a millisecond),
  // or a big import would be read again every time until the next change.
  const mark = history.mark ?? 0
  const changed = await source.changedSince(history.settled ? mark + 1 : Math.max(0, mark - OVERLAP_MS))
  onChange(put(history, changed))
  advanceMark(history, changed, now)

  // Local edits the server never confirmed: refused, or gone meanwhile.
  for (const e of [...history.byId.values()].filter((x) => x.pendingSync)) {
    const real = await source.one(e.id)
    onChange(real ? put(history, { expenses: [real], unreadable: [] }) : drop(history, e.id))
  }

  const size = () => history.byId.size + history.unreadable.size
  if ((await source.count(null, null)) === size()) return
  await repair(history, source, onChange)
  if ((await source.count(null, null)) === size()) return

  // Still different (someone is writing right now, or something unforeseen):
  // start over, but not at every opening.
  if (now - history.resetAt < RESET_EVERY_MS) return
  Object.assign(history, emptyHistory(now))
  await download(history, source, onChange)
}
