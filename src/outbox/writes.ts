/**
 * Everything saved from this phone other than an expense's form (that one is
 * in outbox.ts, with what was typed): recurring expenses, categories, cars,
 * changes to many expenses... If the server refuses one after the app was
 * closed nobody would know, so each is noted until the server answers.
 *
 * Pure: storage is passed in.
 */

export type WriteKind =
  | 'recurring'
  | 'category'
  | 'car'
  | 'event'
  | 'shortcut'
  | 'balances'
  | 'importRule'
  /** One expense: postponed, skipped, deleted... */
  | 'expense'
  /** Several at once, from the selection in Movimenti. */
  | 'expenses'
  | 'backup'

export type WriteAction = 'create' | 'update' | 'delete' | 'order'

export interface Write {
  kind: WriteKind
  action: WriteAction
  /**
   * Document that tells how it went. Writes of several documents go in one
   * batch, all or nothing: any of them will do.
   */
  id: string
  /** To call it by name; found by id when missing. */
  name?: string
  /** How many expenses ('expenses' only). */
  count?: number
  /** What it sets in that document, as JSON and without stamps. */
  fields?: Record<string, unknown>
}

export interface WriteEntry extends Write {
  token: string
  /** This phone's time (ms). */
  at: number
  status: 'sending' | 'refused'
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Refused ones nobody looks at don't pile up. */
const MAX_REFUSED = 30
/** Phones' clocks are a little off. */
const CLOCK_SLACK_MS = 2 * 60 * 1000

export const writesKey = (house: string) => `sossoldi:writes:${house}`

export function readWrites(store: Store | null, house: string): WriteEntry[] {
  try {
    const entries: unknown = JSON.parse(store?.getItem(writesKey(house)) ?? '[]')
    return Array.isArray(entries) ? (entries as WriteEntry[]) : []
  } catch {
    return []
  }
}

export function saveWrites(store: Store | null, house: string, entries: readonly WriteEntry[]): void {
  try {
    if (entries.length === 0) store?.removeItem(writesKey(house))
    else store?.setItem(writesKey(house), JSON.stringify(entries))
  } catch (error) {
    console.warn('Writes not noted', error)
  }
}

const sameThing = (a: Write, b: Write) => a.kind === b.kind && a.id === b.id

/** The server took it: whatever was refused before for the same thing is old news. */
export function writeConfirmed(entries: readonly WriteEntry[], token: string): WriteEntry[] {
  const done = entries.find((e) => e.token === token)
  if (!done) return [...entries]
  return entries.filter((e) => e !== done && !(e.status === 'refused' && sameThing(e, done)))
}

/** Refused: one line for each thing, the latest. */
export function writeRefused(entries: readonly WriteEntry[], token: string): WriteEntry[] {
  const bad = entries.find((e) => e.token === token)
  if (!bad) return [...entries]
  const others = entries.filter((e) => e !== bad && !(e.status === 'refused' && sameThing(e, bad)))
  const next = [...others, { ...bad, status: 'refused' as const }]
  const tooMany = next.filter((e) => e.status === 'refused').length - MAX_REFUSED
  if (tooMany <= 0) return next
  const oldest = new Set(next.filter((e) => e.status === 'refused').slice(0, tooMany))
  return next.filter((e) => !oldest.has(e))
}

function stable(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  )
}

/**
 * Whether a write left over from another time reached the server, given its
 * document now (as JSON; null = it isn't there).
 */
export function writeArrived(entry: WriteEntry, server: Record<string, unknown> | null): boolean {
  if (entry.action === 'delete') return server === null
  // Deleted later by the other phone, perhaps; but a new one never seen is a loss.
  // (Import rules are written the same way, new or not.)
  if (!server) return entry.action !== 'create' && entry.kind !== 'importRule'
  if (entry.action === 'create') return true
  const fields = Object.entries(entry.fields ?? {})
  if (fields.length > 0 && fields.every(([key, value]) => stable(server[key] ?? null) === stable(value ?? null)))
    return true
  // Different: changed again after this write (then it arrived), or still as it was before.
  const changedAt = Date.parse(String(server.updatedAt ?? ''))
  return Number.isFinite(changedAt) && changedAt > entry.at + CLOCK_SLACK_MS
}

/** Where to do it again. */
export function writePlace(write: Pick<Write, 'kind' | 'id' | 'action'>): string {
  switch (write.kind) {
    case 'recurring':
      return '/altro/ricorrenti'
    case 'category':
      return '/altro/categorie'
    case 'car':
      return write.action === 'create' ? '/altro/auto' : `/altro/auto/${write.id}`
    case 'event':
      return write.action === 'create' ? '/altro/eventi' : `/altro/eventi/${write.id}`
    case 'shortcut':
      return '/altro/scorciatoie'
    case 'balances':
      return '/altro/bilancio'
    case 'importRule':
      return '/altro/importa/regole'
    case 'backup':
      return '/altro/backup'
    case 'expense':
    case 'expenses':
      return '/movimenti'
  }
}
