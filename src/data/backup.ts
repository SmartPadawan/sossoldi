import { getDocs, type QuerySnapshot } from 'firebase/firestore'
import { toJson } from './json'
import { balancesCol, carsCol, categoriesCol, eventsCol, expensesCol, membersCol, recurringCol, shortcutsCol } from './refs'

/**
 * "Esporta tutto in JSON": every document of the household, as plain JSON
 * (timestamps as ISO strings), to keep as a safety net. One read per document.
 */

export interface Backup {
  app: 'sossoldi'
  version: 1
  exportedAt: string
  /** true when read from this phone's cache (offline): it may be incomplete. */
  fromCache: boolean
  categories: Record<string, unknown>[]
  expenses: Record<string, unknown>[]
  recurring: Record<string, unknown>[]
  members: Record<string, unknown>[]
  events: Record<string, unknown>[]
  /** Came later: older backups don't have them. */
  shortcuts: Record<string, unknown>[]
  balances: Record<string, unknown>[]
  cars: Record<string, unknown>[]
}

function rows(snap: QuerySnapshot): Record<string, unknown>[] {
  return snap.docs
    .map((d) => ({ id: d.id, ...(toJson(d.data()) as Record<string, unknown>) }))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
}

export async function buildBackup(now: Date = new Date()): Promise<Backup> {
  const [categories, expenses, recurring, members, events, shortcuts, balances, cars] = await Promise.all([
    getDocs(categoriesCol()),
    getDocs(expensesCol()),
    getDocs(recurringCol()),
    getDocs(membersCol()),
    getDocs(eventsCol()),
    getDocs(shortcutsCol()),
    getDocs(balancesCol()),
    getDocs(carsCol()),
  ])
  return {
    app: 'sossoldi',
    version: 1,
    exportedAt: now.toISOString(),
    fromCache: [categories, expenses, recurring, members, events, shortcuts, balances, cars].some((s) => s.metadata.fromCache),
    categories: rows(categories),
    expenses: rows(expenses),
    recurring: rows(recurring),
    members: rows(members),
    events: rows(events),
    shortcuts: rows(shortcuts),
    balances: rows(balances),
    cars: rows(cars),
  }
}

/** Saves the backup as a .json file (Downloads on Android). */
export function downloadBackup(backup: Backup, fileName: string): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
