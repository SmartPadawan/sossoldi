import { beforeEach, describe, expect, it } from 'vitest'
import type { Expense } from '../../src/data/types'
import {
  drop,
  emptyHistory,
  OVERLAP_MS,
  PAGE_SIZE,
  put,
  syncHistory,
  type History,
  type HistorySource,
} from '../../src/history/history'

const T0 = Date.UTC(2026, 0, 1)

const expense = (id: string, date: string, at: number, extra: Partial<Expense> = {}): Expense =>
  ({ id, date, title: id, amountCents: 100, updatedAt: new Date(at), pendingSync: false, ...extra }) as Expense

/** A server in memory, counting the documents read. */
class Server implements HistorySource {
  docs = new Map<string, Expense>()
  broken = new Map<string, string>()
  reads = 0
  now = T0
  failAfterPages = Infinity
  write(id: string, date: string, extra: Partial<Expense> = {}) {
    this.now += 1000
    this.docs.set(id, expense(id, date, this.now, extra))
  }
  private rows(list: Expense[], test: (date: string) => boolean = () => true) {
    const unreadable = [...this.broken].filter(([, date]) => test(date)).map(([id, date]) => ({ id, date }))
    this.reads += list.length + unreadable.length
    return { expenses: list, unreadable }
  }
  async newestChange() {
    this.reads += 1
    return this.docs.size ? Math.max(...[...this.docs.values()].map((e) => e.updatedAt!.getTime())) : null
  }
  async page(until: string | null, size: number, next: unknown) {
    if (this.failAfterPages-- <= 0) throw new Error('offline')
    const all = [...this.docs.values()]
      .filter((e) => !until || e.date <= until)
      .sort((a, b) => b.date.localeCompare(a.date))
    const start = (next as number | null) ?? 0
    const list = all.slice(start, start + size)
    const last = list.length < size
    return { ...this.rows(list, () => last), next: last ? null : start + size }
  }
  async changedSince(ms: number) {
    return this.rows(
      [...this.docs.values()].filter((e) => e.updatedAt!.getTime() > ms),
      () => false,
    )
  }
  async count(from: string | null, to: string | null) {
    this.reads += 1
    const inside = (d: string) => (!from || d >= from) && (!to || d <= to)
    return (
      [...this.docs.values()].filter((e) => inside(e.date)).length + [...this.broken.values()].filter(inside).length
    )
  }
  async range(from: string, to: string) {
    const inside = (d: string) => d >= from && d <= to
    return this.rows(
      [...this.docs.values()].filter((e) => inside(e.date)),
      inside,
    )
  }
  async one(id: string) {
    this.reads += 1
    return this.docs.get(id) ?? null
  }
}

let server: Server
let history: History
const noop = () => undefined
/** The phone's clock follows the server's, unless told otherwise. */
const sync = (now = server.now) => syncHistory(history, server, noop, now)
const later = () => (server.now += 10 * OVERLAP_MS)
const same = () => expect([...history.byId.keys()].sort()).toEqual([...server.docs.keys()].sort())

beforeEach(async () => {
  server = new Server()
  history = emptyHistory()
  // Three years, about 40 a month.
  for (let i = 0; i < 1440; i++) {
    const month = Math.floor(i / 40)
    server.write(
      `e${i}`,
      `${2024 + Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
    )
  }
})

describe('history on the phone', () => {
  it('downloads everything once, newest first, then reads almost nothing', async () => {
    const seen: (string | null)[] = []
    await syncHistory(history, server, () => seen.push(history.loadedFrom))
    same()
    expect(history).toMatchObject({ complete: true, loadedFrom: null })
    expect(seen[0]! > seen[1]!).toBe(true)
    expect(1440 / PAGE_SIZE).toBeGreaterThan(1)

    later()
    server.write('new', '2026-12-20')
    later()
    await sync()
    same()
    server.reads = 0
    await sync()
    expect(server.reads).toBeLessThanOrEqual(3)
  })

  it('does not read a big import again and again', async () => {
    await sync()
    for (let i = 0; i < 300; i++) server.docs.set(`imp${i}`, expense(`imp${i}`, '2026-11-11', server.now + 5000))
    server.now += 6000
    await sync()
    same()
    later()
    await sync()
    server.reads = 0
    await sync()
    expect(server.reads).toBeLessThanOrEqual(2)
  })

  it('sees a write stamped before the mark but landed after it', async () => {
    server.write('fast', '2026-12-28')
    await sync()
    server.docs.set('slow', expense('slow', '2026-12-28', server.now - 500))
    await sync()
    same()
  })

  it('sees additions, edits (of the date too) and nothing twice', async () => {
    await sync()
    later()
    await sync()
    server.write('old-but-added-now', '2024-03-03')
    server.write('e10', '2025-06-06', { title: 'moved' })
    server.reads = 0
    await sync()
    same()
    expect(history.byId.get('e10')).toMatchObject({ date: '2025-06-06', title: 'moved' })
    expect(server.reads).toBeLessThan(5)
  })

  it('notices expenses deleted on the other phone reading only their month again', async () => {
    await sync()
    later()
    await sync()
    server.docs.delete('e5')
    server.docs.delete('e6')
    server.write('added', '2026-12-28')
    server.reads = 0
    await sync()
    same()
    // The month (40), the counts by year and month, the change itself.
    expect(server.reads).toBeLessThan(70)
  })

  it('goes on from where the first download stopped', async () => {
    server.failAfterPages = 1
    await expect(sync()).rejects.toThrow('offline')
    expect(history.complete).toBe(false)
    expect(history.byId.size).toBe(PAGE_SIZE)
    const from = history.loadedFrom!
    server.failAfterPages = Infinity
    server.write('meanwhile', '2026-12-28')
    server.reads = 0
    await sync()
    same()
    expect(history.complete).toBe(true)
    expect(from > '2024-01-01').toBe(true)
    expect(server.reads).toBeLessThan(1440)
  })

  it('drops what the server refused and keeps its version of refused edits', async () => {
    await sync()
    put(history, { expenses: [expense('ghost', '2026-12-01', T0, { pendingSync: true })], unreadable: [] })
    put(history, { expenses: [{ ...server.docs.get('e7')!, title: 'refused', pendingSync: true }], unreadable: [] })
    await sync()
    same()
    expect(history.byId.get('e7')?.title).toBe('e7')
  })

  it('counts the documents it cannot read, without downloading them forever', async () => {
    server.broken.set('odd', '2025-02-02')
    await sync()
    expect(history.unreadable.get('odd')).toBe('2025-02-02')
    server.reads = 0
    await sync()
    expect(server.reads).toBeLessThan(200)
  })

  it('starts over when it cannot make ends meet, but at most once a week', async () => {
    await sync()
    // A whole year this phone knows nothing about, with old stamps.
    for (let i = 0; i < 5; i++) server.docs.set(`lost${i}`, expense(`lost${i}`, '2020-01-01', T0 - 1e9))
    const now = Date.UTC(2027, 0, 1)
    await sync(now)
    same()
    server.docs.set('lost-again', expense('lost-again', '2019-01-01', T0 - 1e9))
    server.reads = 0
    await sync(now + 1000)
    expect(server.reads).toBeLessThan(200)
    await sync(now + 8 * 24 * 60 * 60 * 1000)
    same()
  })

  it('works for a house with no expenses', async () => {
    server = new Server()
    await sync()
    expect(history.complete).toBe(true)
    server.write('first', '2026-01-01')
    await sync()
    same()
    expect([...drop(history, 'first')]).toEqual(['2026'])
  })
})

describe('the format saved on the phone', () => {
  it('changes with Expense: raise FORMAT in src/history/store.ts when this list changes', () => {
    const fields: Record<keyof Expense, true> = {
      id: true, title: true, amountCents: true, date: true, categoryId: true, subcategoryId: true, note: true,
      receipt: true, receiptPending: true, hasReceipt: true, status: true, recurringId: true, dueDate: true,
      postponedTo: true, eventId: true, deductible: true, warrantyUntil: true, importRef: true, carId: true,
      odometerKm: true, refuel: true, carDeadline: true, createdBy: true, createdAt: true, updatedBy: true,
      updatedAt: true, pendingSync: true,
    } // prettier-ignore
    expect(Object.keys(fields)).toHaveLength(27)
  })
})
