import { addDaysYmd, monthStart, nextMonthStart, sameDayPreviousMonth, type Ymd } from '../lib/dates'
import { normalizeText } from '../lib/text'
import { isEmptySearch, matchesSearch, parseSearch } from './search'
import type { Category, Expense } from './types'

/** Only confirmed expenses count in totals, budgets, charts and reports. */
export function isCounted(expense: Expense): boolean {
  return expense.status === 'confirmed'
}

/**
 * Categories whose expenses stay out of totals, budgets, charts and reports
 * ("Fuori dai totali"): the ones marked, and every subcategory of a marked
 * main category.
 */
export function outOfTotalsIds(categories: readonly Category[]): Set<string> {
  const marked = new Set(categories.filter((c) => c.outOfTotals).map((c) => c.id))
  for (const c of categories) if (c.parentId && marked.has(c.parentId)) marked.add(c.id)
  return marked
}

export function isOutOfTotals(
  expense: Pick<Expense, 'categoryId' | 'subcategoryId'>,
  out: ReadonlySet<string>,
): boolean {
  return out.has(expense.categoryId) || (expense.subcategoryId !== null && out.has(expense.subcategoryId))
}

/** The expenses that count in totals (the others are still listed in Movimenti). */
export function inTotals(expenses: Expense[], out: ReadonlySet<string>): Expense[] {
  return out.size === 0 ? expenses : expenses.filter((e) => !isOutOfTotals(e, out))
}

/** Confirmed expenses of the month containing `day` that are out of totals. */
export function outOfTotalsInRange(expenses: Expense[], out: ReadonlySet<string>, from: Ymd, toExclusive: Ymd): number {
  return out.size === 0 ? 0 : sumCents(inRange(expenses, from, toExclusive).filter((e) => isOutOfTotals(e, out)))
}

export function sumCents(expenses: Expense[]): number {
  return expenses.reduce((total, e) => total + e.amountCents, 0)
}

/** Confirmed expenses with from <= date < toExclusive. */
export function inRange(expenses: Expense[], from: Ymd, toExclusive: Ymd): Expense[] {
  return expenses.filter((e) => isCounted(e) && e.date >= from && e.date < toExclusive)
}

export interface MonthSummary {
  totalCents: number
  /** Previous month, from its first day to the same day as today. */
  previousToDateCents: number
  /** Change vs previousToDateCents (0.12 = +12%), null when there is nothing to compare. */
  change: number | null
  /** This month's total per author (uid → cents), in the order each first appears. */
  byMember: Map<string, number>
}

export function monthSummary(expenses: Expense[], today: Ymd): MonthSummary {
  const start = monthStart(today)
  const month = inRange(expenses, start, nextMonthStart(today))
  const totalCents = sumCents(month)
  const byMember = new Map<string, number>()
  for (const e of month) byMember.set(e.createdBy, (byMember.get(e.createdBy) ?? 0) + e.amountCents)
  const previousStart = monthStart(sameDayPreviousMonth(today))
  const previousToDateCents = sumCents(
    inRange(expenses, previousStart, addDaysYmd(sameDayPreviousMonth(today), 1)),
  )
  const change = previousToDateCents > 0 ? (totalCents - previousToDateCents) / previousToDateCents : null
  return { totalCents, previousToDateCents, change, byMember }
}

/** Newest first: by date, then by insertion time. */
export function compareNewestFirst(a: Expense, b: Expense): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  const at = a.createdAt?.getTime() ?? Number.MAX_SAFE_INTEGER
  const bt = b.createdAt?.getTime() ?? Number.MAX_SAFE_INTEGER
  return bt - at
}

export function latestExpenses(expenses: Expense[], count: number): Expense[] {
  return expenses.filter(isCounted).sort(compareNewestFirst).slice(0, count)
}

/**
 * The main categories to offer first (expense sheet chips, the "+" fan): most
 * used in the last 60 days, then by order.
 */
export function quickCategories(
  expenses: Expense[],
  today: Ymd,
  mainCategories: Category[],
  categoryById: Map<string, Category>,
  count: number,
): Category[] {
  const used = mostUsedCategoryIds(expenses, today)
    .map((id) => categoryById.get(id))
    .filter((c): c is Category => c !== undefined && c.parentId === null)
  const rest = mainCategories.filter((c) => !used.includes(c))
  return [...used, ...rest].slice(0, count)
}

/** Main category ids by number of confirmed expenses in the last `days` days. */
export function mostUsedCategoryIds(expenses: Expense[], today: Ymd, days = 60): string[] {
  const from = addDaysYmd(today, -days)
  const counts = new Map<string, number>()
  for (const e of expenses) {
    if (!isCounted(e) || e.date < from || e.date > today) continue
    counts.set(e.categoryId, (counts.get(e.categoryId) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id)
}

export interface TitleSuggestion {
  title: string
  categoryId: string
  subcategoryId: string | null
}

/**
 * Past titles matching what the user is typing, newest use first; each one
 * carries the category used the last time with that title.
 */
export function titleSuggestions(expenses: Expense[], typed: string, max = 5): TitleSuggestion[] {
  const needle = normalizeText(typed)
  if (!needle) return []
  const latest = new Map<string, Expense>()
  for (const e of [...expenses].sort(compareNewestFirst)) {
    const key = normalizeText(e.title)
    if (key && !latest.has(key)) latest.set(key, e)
  }
  const starts: TitleSuggestion[] = []
  const contains: TitleSuggestion[] = []
  for (const [key, e] of latest) {
    const suggestion = { title: e.title, categoryId: e.categoryId, subcategoryId: e.subcategoryId }
    if (key.startsWith(needle)) starts.push(suggestion)
    else if (key.includes(needle)) contains.push(suggestion)
  }
  return [...starts, ...contains].slice(0, max)
}

export interface DayGroup {
  date: Ymd
  totalCents: number
  expenses: Expense[]
}

/** Expenses per day, newest first; the day total leaves out the expenses out of totals. */
export function groupByDay(expenses: Expense[], out: ReadonlySet<string> = new Set()): DayGroup[] {
  const groups: DayGroup[] = []
  for (const e of [...expenses].sort(compareNewestFirst)) {
    const cents = isOutOfTotals(e, out) ? 0 : e.amountCents
    const last = groups[groups.length - 1]
    if (last && last.date === e.date) {
      last.expenses.push(e)
      last.totalCents += cents
    } else {
      groups.push({ date: e.date, totalCents: cents, expenses: [e] })
    }
  }
  return groups
}

export type ReceiptFilter = 'any' | 'with' | 'without'

export interface ExpenseFilters {
  from: Ymd | null
  to: Ymd | null
  /** Main category ids to show; null = all. */
  categoryIds: string[] | null
  /** One subcategory only ({ id: null } = without subcategory); null = any. */
  subcategory?: { id: string | null } | null
  receipt: ReceiptFilter
  /** Member uids; null = everyone. */
  createdBy: string[] | null
  search: string
}

export const NO_FILTERS: ExpenseFilters = {
  from: null,
  to: null,
  categoryIds: null,
  receipt: 'any',
  createdBy: null,
  search: '',
}

export function filterExpenses(expenses: Expense[], filters: ExpenseFilters): Expense[] {
  const query = parseSearch(filters.search)
  const searching = !isEmptySearch(query)
  const categories = filters.categoryIds && new Set(filters.categoryIds)
  const authors = filters.createdBy && new Set(filters.createdBy)
  return expenses.filter(
    (e) =>
      isCounted(e) &&
      (!filters.from || e.date >= filters.from) &&
      (!filters.to || e.date <= filters.to) &&
      (!categories || categories.has(e.categoryId)) &&
      (!filters.subcategory || e.subcategoryId === filters.subcategory.id) &&
      (filters.receipt === 'any' || (filters.receipt === 'with') === e.hasReceipt) &&
      (!authors || authors.has(e.createdBy)) &&
      (!searching || matchesSearch(e, query)),
  )
}

/** Title shown for an expense: its own, else subcategory, else category name. */
export function displayTitle(expense: Expense, categoryById: Map<string, Category>): string {
  if (expense.title.trim()) return expense.title
  const sub = expense.subcategoryId ? categoryById.get(expense.subcategoryId) : undefined
  return sub?.name ?? categoryById.get(expense.categoryId)?.name ?? 'Spesa'
}

/** "Economia di casa › Bollette" */
export function categoryPath(expense: Expense, categoryById: Map<string, Category>): string {
  const main = categoryById.get(expense.categoryId)?.name ?? 'Generali'
  const sub = expense.subcategoryId ? categoryById.get(expense.subcategoryId)?.name : undefined
  return sub ? `${main} › ${sub}` : main
}
