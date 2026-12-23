import {
  BALANCE_START_YEAR,
  balanceTotal,
  investedTotal,
  yearBilancio,
  type AccountBalance,
  type YearBilancio,
} from '../../src/balance/bilancio'
import { fill } from '../../src/copy/it'
import { reports } from '../../src/copy/reports'
import { GENERALI_ID } from './config'
import type { Category, Expense, Member, SpendingEvent } from './model'

/**
 * Report contents, computed from plain data (no Apps Script services):
 * the sheets code only lays these numbers out.
 * Only confirmed expenses count. "No comparison data" is null (shown as n/d).
 */

export interface Lookup {
  categories: Category[]
  members: Member[]
  events?: SpendingEvent[]
}

export interface Comparison {
  /** Total of the base period, null when it has no expenses at all. */
  base: number | null
  diff: number | null
  /** 0.12 = +12%; null when there is nothing to compare with. */
  pct: number | null
}

export interface DetailRow {
  id: string
  date: string
  title: string
  amountCents: number
  category: string
  subcategory: string
  note: string
  author: string
  recurring: boolean
  /** Event name, '' when the expense is in none. */
  event: string
  receiptPath: string | null
  /** In a category "fuori dai totali": listed, not counted. */
  outOfTotals: boolean
}

/** Expenses of categories "fuori dai totali": in the detail, not in the totals. */
export interface OutOfTotals {
  total: number
  count: number
  /** "Risparmio › Polizza vita", biggest first. */
  categories: { name: string; total: number }[]
}

export interface SubRow {
  name: string
  total: number
  diffPrevious: number | null
  diffLastYear: number | null
}

export interface CategoryRow {
  id: string
  name: string
  total: number
  budget: number | null
  /** 0.8 = 80% of the budget. */
  budgetUsed: number | null
  diffPrevious: number | null
  diffLastYear: number | null
  subs: SubRow[]
}

export interface MonthPeriod {
  year: number
  /** 1–12 */
  month: number
  from: string
  to: string
  /** "Settembre 2026" */
  label: string
}

/** One event's share of the month: its own sheet in the monthly report. */
export interface EventSection {
  id: string
  name: string
  total: number
  count: number
  /** Main categories of the event in this month, biggest first. */
  categories: { name: string; total: number }[]
  detail: DetailRow[]
}

export interface MonthlyReport {
  period: MonthPeriod
  previous: MonthPeriod
  lastYear: MonthPeriod
  total: number
  count: number
  average: number | null
  max: DetailRow | null
  vsPrevious: Comparison
  vsLastYear: Comparison
  categories: CategoryRow[]
  detail: DetailRow[]
  /** Events with expenses this month, biggest first. */
  events: EventSection[]
  outOfTotals: OutOfTotals
}

export interface MatrixRow {
  name: string
  months: number[]
  total: number
}

export interface YearCategoryRow {
  name: string
  total: number
  budgetYear: number | null
  budgetUsed: number | null
  vsPreviousYear: Comparison
}

/** Expenses marked deductible: the 730 sheet of the yearly report. */
export interface TaxSection {
  total: number
  count: number
  /** Deductible expenses without a receipt photo (to fix in the app). */
  missingReceipts: number
  /** Per main category (health, bonus mobili, ristrutturazione…), biggest first. */
  categories: { name: string; total: number; count: number }[]
  detail: DetailRow[]
}

/** Balances at 31 December of the year before (start) and of the year (end), null when not written down. */
export interface YearBalances {
  start: AccountBalance[] | null
  end: AccountBalance[] | null
}

/** The "Bilancio" sheet: the year-end totals and, with both, the balance sheet. */
export interface BilancioSection {
  start: number | null
  end: number | null
  /** Of which invested (null with the year end missing). */
  investedStart: number | null
  investedEnd: number | null
  result: YearBilancio | null
}

export interface YearlyReport {
  year: number
  total: number
  count: number
  vsPreviousYear: Comparison
  monthlyAverage: number
  maxMonth: { month: number; total: number } | null
  minMonth: { month: number; total: number } | null
  matrix: MatrixRow[]
  monthTotals: number[]
  categories: YearCategoryRow[]
  detail: DetailRow[]
  tax: TaxSection
  outOfTotals: OutOfTotals
  /** Null without balances to show (before the first year-end balances). */
  bilancio: BilancioSection | null
}

// ---- Dates ------------------------------------------------------------------

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function monthPeriod(year: number, month: number): MonthPeriod {
  return {
    year,
    month,
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(daysInMonth(year, month))}`,
    label: `${reports.months[month - 1]} ${year}`,
  }
}

/** The month before (year, month). */
export function previousMonth(year: number, month: number): { year: number; month: number } {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 }
}

// ---- Helpers ----------------------------------------------------------------

export function counted(expenses: Expense[]): Expense[] {
  return expenses.filter((e) => e.status === 'confirmed')
}

function sum(expenses: Expense[]): number {
  return expenses.reduce((total, e) => total + e.amountCents, 0)
}

/**
 * Compare a total with a base period. `periodHasData` false (the base period
 * has no expenses at all, e.g. the first year) → n/d; otherwise a category
 * with nothing back then compares with 0.
 */
export function compare(total: number, base: Expense[], periodHasData = base.length > 0): Comparison {
  if (!periodHasData) return { base: null, diff: null, pct: null }
  const baseTotal = sum(base)
  return { base: baseTotal, diff: total - baseTotal, pct: baseTotal > 0 ? (total - baseTotal) / baseTotal : null }
}

interface Index {
  byId: Map<string, Category>
  /** Marked "fuori dai totali", with the subcategories of a marked main category. */
  out: Set<string>
  mains: Category[]
  subsOf: (id: string) => Category[]
  memberName: (uid: string) => string
  eventName: (id: string | null) => string
}

function index(lookup: Lookup): Index {
  const byId = new Map(lookup.categories.map((c) => [c.id, c]))
  const byOrder = (a: Category, b: Category) => a.order - b.order || a.name.localeCompare(b.name, 'it')
  const mains = lookup.categories.filter((c) => c.parentId === null).sort(byOrder)
  const members = new Map(lookup.members.map((m) => [m.uid, m.displayName || m.email]))
  const events = new Map((lookup.events ?? []).map((e) => [e.id, e.name]))
  const out = new Set(lookup.categories.filter((c) => c.outOfTotals).map((c) => c.id))
  for (const c of lookup.categories) if (c.parentId && out.has(c.parentId)) out.add(c.id)
  return {
    byId,
    out,
    mains,
    subsOf: (id) => lookup.categories.filter((c) => c.parentId === id).sort(byOrder),
    memberName: (uid) => members.get(uid) ?? reports.someone,
    // A deleted event leaves its id on the expenses: show nothing rather than an id.
    eventName: (id) => (id ? (events.get(id) ?? '') : ''),
  }
}

/** Main category id; unknown or deleted ones count as Generali (as in the app). */
function mainId(e: Expense, idx: Index): string {
  const main = idx.byId.get(e.categoryId)
  return main && main.parentId === null ? main.id : GENERALI_ID
}

/** Subcategory id, or null when missing or no longer under that main category. */
function subId(e: Expense, idx: Index): string | null {
  const sub = e.subcategoryId ? idx.byId.get(e.subcategoryId) : undefined
  return sub && sub.parentId === mainId(e, idx) ? sub.id : null
}

function isOut(e: Expense, idx: Index): boolean {
  return idx.out.has(e.categoryId) || (e.subcategoryId !== null && idx.out.has(e.subcategoryId))
}

/** Confirmed expenses split into counted and "fuori dai totali". */
function splitOut(expenses: Expense[], idx: Index): { counted: Expense[]; out: Expense[] } {
  const all = counted(expenses)
  return { counted: all.filter((e) => !isOut(e, idx)), out: all.filter((e) => isOut(e, idx)) }
}

function outOfTotals(out: Expense[], idx: Index): OutOfTotals {
  const byPath = new Map<string, number>()
  for (const e of out) {
    const main = mainName(mainId(e, idx), idx)
    const sub = subId(e, idx)
    const name = sub ? `${main} › ${idx.byId.get(sub)?.name ?? ''}` : main
    byPath.set(name, (byPath.get(name) ?? 0) + e.amountCents)
  }
  return {
    total: sum(out),
    count: out.length,
    categories: [...byPath].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total),
  }
}

function mainName(id: string, idx: Index): string {
  return idx.byId.get(id)?.name ?? reports.generali
}

function detailRows(expenses: Expense[], idx: Index): DetailRow[] {
  return [...expenses]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((e) => {
      const main = mainId(e, idx)
      const sub = subId(e, idx)
      const subName = sub ? (idx.byId.get(sub)?.name ?? '') : ''
      return {
        id: e.id,
        date: e.date,
        title: e.title.trim() || subName || mainName(main, idx),
        amountCents: e.amountCents,
        category: mainName(main, idx),
        subcategory: subName,
        note: e.note,
        author: idx.memberName(e.createdBy),
        recurring: e.recurringId !== null,
        event: idx.eventName(e.eventId),
        receiptPath: e.receipt?.path ?? null,
        outOfTotals: isOut(e, idx),
      }
    })
}

/** Main category ids in category order, "Generali" (and unknown ones) at its place. */
function orderedMainIds(idx: Index): string[] {
  const ids = idx.mains.map((c) => c.id)
  return ids.includes(GENERALI_ID) ? ids : [...ids, GENERALI_ID]
}

function byMain(expenses: Expense[], idx: Index): Map<string, Expense[]> {
  const groups = new Map<string, Expense[]>()
  for (const e of expenses) {
    const id = mainId(e, idx)
    groups.set(id, [...(groups.get(id) ?? []), e])
  }
  return groups
}

// ---- Monthly ----------------------------------------------------------------

export interface MonthlyInput {
  year: number
  month: number
  /** Any status; filtered here. */
  current: Expense[]
  previous: Expense[]
  lastYear: Expense[]
}

export function monthlyReport(input: MonthlyInput, lookup: Lookup): MonthlyReport {
  const idx = index(lookup)
  const period = monthPeriod(input.year, input.month)
  const prev = previousMonth(input.year, input.month)
  const split = splitOut(input.current, idx)
  const current = split.counted
  const previous = splitOut(input.previous, idx).counted
  const lastYear = splitOut(input.lastYear, idx).counted
  const total = sum(current)
  // The detail lists everything, "fuori dai totali" included (marked).
  const detail = detailRows([...current, ...split.out], idx)

  const cur = byMain(current, idx)
  const pre = byMain(previous, idx)
  const ly = byMain(lastYear, idx)
  const diffOrNull = (value: number, base: Expense[] | undefined, periodBase: Expense[]) =>
    periodBase.length === 0 ? null : value - sum(base ?? [])

  const categories: CategoryRow[] = []
  for (const id of orderedMainIds(idx)) {
    const category = idx.byId.get(id)
    const list = cur.get(id) ?? []
    const budget = category?.budgetMonthlyCents ?? null
    if (list.length === 0 && !pre.get(id) && !ly.get(id) && budget === null) continue
    const catTotal = sum(list)
    // Subcategories in their order, then "Senza sottocategoria".
    const subIds: (string | null)[] = [...idx.subsOf(id).map((s) => s.id), null]
    const subs: SubRow[] = []
    for (const sid of subIds) {
      const inSub = (e: Expense) => subId(e, idx) === sid
      const subCur = list.filter(inSub)
      const subPre = (pre.get(id) ?? []).filter(inSub)
      const subLy = (ly.get(id) ?? []).filter(inSub)
      if (subCur.length === 0 && subPre.length === 0 && subLy.length === 0) continue
      const subTotal = sum(subCur)
      subs.push({
        name: sid ? (idx.byId.get(sid)?.name ?? '') : reports.noSubcategory,
        total: subTotal,
        diffPrevious: diffOrNull(subTotal, subPre, previous),
        diffLastYear: diffOrNull(subTotal, subLy, lastYear),
      })
    }
    categories.push({
      id,
      name: mainName(id, idx),
      total: catTotal,
      budget,
      budgetUsed: budget ? catTotal / budget : null,
      diffPrevious: diffOrNull(catTotal, pre.get(id), previous),
      diffLastYear: diffOrNull(catTotal, ly.get(id), lastYear),
      subs,
    })
  }

  // One section per event that still exists and has expenses this month.
  const byEvent = new Map<string, Expense[]>()
  for (const e of current) {
    if (e.eventId && idx.eventName(e.eventId)) byEvent.set(e.eventId, [...(byEvent.get(e.eventId) ?? []), e])
  }
  const events: EventSection[] = [...byEvent].map(([id, list]) => ({
    id,
    name: idx.eventName(id),
    total: sum(list),
    count: list.length,
    categories: [...byMain(list, idx)]
      .map(([mid, items]) => ({ name: mainName(mid, idx), total: sum(items) }))
      .sort((a, b) => b.total - a.total),
    detail: detailRows(list, idx),
  }))
  events.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'it'))

  const max = detail.reduce<DetailRow | null>(
    (best, row) => (row.outOfTotals || (best && row.amountCents <= best.amountCents) ? best : row),
    null,
  )
  return {
    period,
    previous: monthPeriod(prev.year, prev.month),
    lastYear: monthPeriod(input.year - 1, input.month),
    total,
    count: current.length,
    average: current.length ? Math.round(total / current.length) : null,
    max,
    vsPrevious: compare(total, previous),
    vsLastYear: compare(total, lastYear),
    categories,
    detail,
    events,
    outOfTotals: outOfTotals(split.out, idx),
  }
}

// ---- Yearly -----------------------------------------------------------------

export function yearlyReport(
  year: number,
  currentAll: Expense[],
  previousAll: Expense[],
  lookup: Lookup,
  balances?: YearBalances,
): YearlyReport {
  const idx = index(lookup)
  const split = splitOut(currentAll, idx)
  const current = split.counted
  const previous = splitOut(previousAll, idx).counted
  const total = sum(current)
  const monthOf = (e: Expense) => Number(e.date.slice(5, 7)) - 1

  const monthTotals = Array.from({ length: 12 }, () => 0)
  for (const e of current) monthTotals[monthOf(e)] += e.amountCents

  const cur = byMain(current, idx)
  const pre = byMain(previous, idx)
  const matrix: MatrixRow[] = []
  const categories: YearCategoryRow[] = []
  for (const id of orderedMainIds(idx)) {
    const list = cur.get(id) ?? []
    const budget = idx.byId.get(id)?.budgetMonthlyCents ?? null
    if (list.length === 0 && !pre.get(id) && budget === null) continue
    const months = Array.from({ length: 12 }, () => 0)
    for (const e of list) months[monthOf(e)] += e.amountCents
    const catTotal = sum(list)
    matrix.push({ name: mainName(id, idx), months, total: catTotal })
    const budgetYear = budget ? budget * 12 : null
    categories.push({
      name: mainName(id, idx),
      total: catTotal,
      budgetYear,
      budgetUsed: budgetYear ? catTotal / budgetYear : null,
      vsPreviousYear: compare(catTotal, pre.get(id) ?? [], previous.length > 0),
    })
  }

  // Cheapest/most expensive among months with at least one expense.
  const active = monthTotals.map((t, i) => ({ month: i + 1, total: t })).filter((m) => m.total > 0)
  const maxMonth = active.reduce<(typeof active)[number] | null>((b, m) => (!b || m.total > b.total ? m : b), null)
  const minMonth = active.reduce<(typeof active)[number] | null>((b, m) => (!b || m.total < b.total ? m : b), null)

  return {
    year,
    total,
    count: current.length,
    vsPreviousYear: compare(total, previous),
    monthlyAverage: Math.round(total / 12),
    maxMonth,
    minMonth,
    matrix,
    monthTotals,
    categories,
    detail: detailRows([...current, ...split.out], idx),
    // A deductible expense counts for the 730 even when it is out of the household totals.
    tax: taxSection([...current, ...split.out], idx),
    outOfTotals: outOfTotals(split.out, idx),
    bilancio: balances ? bilancioSection(year, balances, total, sum(split.out)) : null,
  }
}

/** Same numbers as the app's Altro › Bilancio. Before the first year-end balances there is no sheet. */
function bilancioSection(year: number, balances: YearBalances, spent: number, out: number): BilancioSection | null {
  if (year < BALANCE_START_YEAR && !balances.start && !balances.end) return null
  return {
    start: balances.start ? balanceTotal(balances.start) : null,
    end: balances.end ? balanceTotal(balances.end) : null,
    investedStart: balances.start ? investedTotal(balances.start) : null,
    investedEnd: balances.end ? investedTotal(balances.end) : null,
    result: yearBilancio(year, balances.start, balances.end, spent, out),
  }
}

function taxSection(expenses: Expense[], idx: Index): TaxSection {
  const deductible = expenses.filter((e) => e.deductible)
  const categories = [...byMain(deductible, idx)]
    .map(([id, list]) => ({ name: mainName(id, idx), total: sum(list), count: list.length }))
    .sort((a, b) => b.total - a.total)
  return {
    total: sum(deductible),
    count: deductible.length,
    missingReceipts: deductible.filter((e) => !e.receipt).length,
    categories,
    detail: detailRows(deductible, idx),
  }
}

// ---- Names ------------------------------------------------------------------

/** "So'ssoldi 2026-09 Settembre" */
export function monthlyFileName(year: number, month: number): string {
  return fill(reports.monthlyName, { anno: year, mm: pad(month), mese: reports.months[month - 1] })
}

/** "So'ssoldi 2026 – Annuale" */
export function yearlyFileName(year: number): string {
  return fill(reports.yearlyName, { anno: year })
}

/** Receipt copy on Drive: "2026-09-12 Enel (abc123).jpg" — the id makes it findable again. */
export function receiptFileName(row: Pick<DetailRow, 'date' | 'title' | 'id' | 'receiptPath'>): string {
  const extension = row.receiptPath?.match(/\.(jpe?g|png|webp)$/i)?.[1]?.toLowerCase() ?? 'jpg'
  const title = row.title.replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
  return `${row.date} ${title} (${row.id}).${extension}`
}

/** The expense id inside a receipt file name, or null. */
export function receiptIdFromName(name: string): string | null {
  return name.match(/\(([^()]+)\)\.[a-z]+$/i)?.[1] ?? null
}
