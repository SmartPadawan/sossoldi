import type { AccountBalance } from '../../src/balance/bilancio'
import type { Frequency, FrequencyType } from '../../src/recurring/schedule'
import type { Doc } from './firestore'
import { Timestamp, type Plain } from './values'

/** Plain models read from Firestore (the app's documents, see PROMPT_SOSSOLDI.md §5). */

export interface Category {
  id: string
  name: string
  parentId: string | null
  order: number
  budgetMonthlyCents: number | null
  /** "Fuori dai totali": its expenses are listed but not counted. */
  outOfTotals: boolean
}

export interface Member {
  uid: string
  email: string
  displayName: string
}

export interface Receipt {
  path: string
}

export interface Expense {
  id: string
  title: string
  amountCents: number
  date: string
  categoryId: string
  subcategoryId: string | null
  note: string
  receipt: Receipt | null
  status: 'confirmed' | 'pending' | 'skipped'
  recurringId: string | null
  /** The event it belongs to (app: Altro › Eventi), if any. */
  eventId: string | null
  /** Marked tax-deductible (730) in the app. */
  deductible: boolean
  createdBy: string
}

/** An event: expenses of different categories grouped under one name. */
export interface SpendingEvent {
  id: string
  name: string
}

export interface Recurring {
  id: string
  title: string
  amountCents: number
  amountType: 'fixed' | 'variable'
  categoryId: string
  subcategoryId: string | null
  note: string
  /** The car its occurrences are linked to (app: Altro › Auto), if any. */
  carId: string | null
  frequency: Frequency
  startDate: string
  endDate: string | null
  active: boolean
  generatedThrough: string
}

type Data = { [key: string]: Plain }

/** A nested map value, or null. */
function map(value: Plain | undefined): Data | null {
  return value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Timestamp) ? value : null
}

function str(data: Data, key: string, fallback = ''): string {
  const value = data[key]
  return typeof value === 'string' ? value : fallback
}

function strOrNull(data: Data, key: string): string | null {
  const value = data[key]
  return typeof value === 'string' && value !== '' ? value : null
}

function num(data: Data, key: string, fallback = 0): number {
  const value = data[key]
  return typeof value === 'number' ? value : fallback
}

export function toCategory(doc: Doc): Category {
  const budget = doc.data.budgetMonthlyCents
  return {
    id: doc.id,
    name: str(doc.data, 'name', doc.id),
    parentId: strOrNull(doc.data, 'parentId'),
    order: num(doc.data, 'order'),
    budgetMonthlyCents: typeof budget === 'number' && budget > 0 ? budget : null,
    outOfTotals: doc.data.outOfTotals === true,
  }
}

export function toMember(doc: Doc): Member {
  return { uid: doc.id, email: str(doc.data, 'email'), displayName: str(doc.data, 'displayName') }
}

export function toExpense(doc: Doc): Expense {
  const d = doc.data
  const receipt = map(d.receipt)
  const status = str(d, 'status', 'confirmed')
  return {
    id: doc.id,
    title: str(d, 'title'),
    amountCents: num(d, 'amountCents'),
    date: str(d, 'date'),
    categoryId: str(d, 'categoryId'),
    subcategoryId: strOrNull(d, 'subcategoryId'),
    note: str(d, 'note'),
    receipt: receipt && typeof receipt.path === 'string' ? { path: receipt.path } : null,
    status: status === 'pending' || status === 'skipped' ? status : 'confirmed',
    recurringId: strOrNull(d, 'recurringId'),
    eventId: strOrNull(d, 'eventId'),
    deductible: d.deductible === true,
    createdBy: str(d, 'createdBy'),
  }
}

export function toEvent(doc: Doc): SpendingEvent {
  return { id: doc.id, name: str(doc.data, 'name', doc.id) }
}

export function toRecurring(doc: Doc): Recurring | null {
  const d = doc.data
  const f = map(d.frequency)
  if (!f) return null
  const type = typeof f.type === 'string' ? (f.type as FrequencyType) : 'monthly'
  const months = Array.isArray(f.months) ? f.months.filter((m): m is number => typeof m === 'number') : undefined
  const startDate = str(d, 'startDate')
  const generatedThrough = str(d, 'generatedThrough')
  if (!startDate || !generatedThrough) return null
  return {
    id: doc.id,
    title: str(d, 'title'),
    amountCents: num(d, 'amountCents'),
    amountType: str(d, 'amountType') === 'variable' ? 'variable' : 'fixed',
    categoryId: str(d, 'categoryId'),
    subcategoryId: strOrNull(d, 'subcategoryId'),
    note: str(d, 'note'),
    carId: strOrNull(d, 'carId'),
    frequency: { type, dayOfMonth: typeof f.dayOfMonth === 'number' ? f.dayOfMonth : 1, months },
    startDate,
    endDate: strOrNull(d, 'endDate'),
    active: d.active === true,
    generatedThrough,
  }
}

/** Balances at 31 December (app: Altro › Bilancio), one per account; null when malformed. */
export function toBalances(doc: Doc): AccountBalance[] | null {
  const list = doc.data.accounts
  if (!Array.isArray(list) || list.length === 0) return null
  const accounts: AccountBalance[] = []
  for (const item of list) {
    const entry = map(item)
    const amount = entry?.amountCents
    if (!entry || typeof amount !== 'number' || !Number.isInteger(amount)) return null
    accounts.push({ name: str(entry, 'name'), amountCents: amount, investment: entry.investment === true })
  }
  return accounts
}
