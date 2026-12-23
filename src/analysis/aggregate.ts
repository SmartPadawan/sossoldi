import { format } from 'date-fns'
import { it } from 'date-fns/locale'
import { categoryColor } from '../categories/palette'
import { copy } from '../copy/it'
import { GENERALI_ID } from '../data/seed'
import { isCounted } from '../data/selectors'
import type { Category, Expense } from '../data/types'
import { addDaysYmd, addMonthsYmd, fromYmd, monthStart, weekStart, type Ymd } from '../lib/dates'
import type { Granularity, Range } from './periods'

/** Slice keys that are not category ids. */
export const NO_SUB = '__none'
export const OTHER = '__other'

/** Where a legend row leads in Movimenti. */
export interface SliceTarget {
  categoryId: string
  /** null = the whole category; { id: null } = only without subcategory. */
  subcategory: { id: string | null } | null
}

export interface Slice {
  key: string
  label: string
  /** CSS color of the mark (never used for text). */
  color: string
  cents: number
  /** Of the level total, 0–1. */
  share: number
  /** Main category whose subcategories can be opened. */
  drillId: string | null
  target: SliceTarget | null
}

export interface CategoryLookup {
  categoryById: Map<string, Category>
  subcategoriesOf: (parentId: string) => Category[]
}

const CHART_SLOTS = 8
const OTHER_COLOR = 'var(--chart-other)'

function slotColor(index: number): string {
  return index < CHART_SLOTS ? `var(--chart-${index + 1})` : OTHER_COLOR
}

/** Main category of an expense; unknown ones count as "Generali". */
export function mainIdOf(expense: Expense, categoryById: Map<string, Category>): string {
  const main = categoryById.get(expense.categoryId)
  return main && main.parentId === null ? main.id : GENERALI_ID
}

/** Subcategory of an expense, or NO_SUB (also for a sub that moved elsewhere). */
function subKeyOf(expense: Expense, mainId: string, categoryById: Map<string, Category>): string {
  const sub = expense.subcategoryId ? categoryById.get(expense.subcategoryId) : undefined
  return sub && sub.parentId === mainId ? sub.id : NO_SUB
}

/**
 * Key of an expense at a level: its main category (parentId null) or its
 * subcategory inside parentId. null when it doesn't belong to the level or its
 * category is hidden.
 */
export function levelKey(
  expense: Expense,
  parentId: string | null,
  lookup: CategoryLookup,
  hidden: ReadonlySet<string>,
): string | null {
  if (!isCounted(expense)) return null
  const mainId = mainIdOf(expense, lookup.categoryById)
  if (parentId === null) return hidden.has(mainId) ? null : mainId
  return mainId === parentId ? subKeyOf(expense, mainId, lookup.categoryById) : null
}

function bySizeThenName(a: Slice, b: Slice): number {
  return b.cents - a.cents || a.label.localeCompare(b.label, 'it')
}

/** Totals per category (or per subcategory of parentId), biggest first; empty ones left out. */
export function breakdown(
  expenses: Expense[],
  parentId: string | null,
  lookup: CategoryLookup,
  hidden: ReadonlySet<string> = new Set(),
): Slice[] {
  const sums = new Map<string, number>()
  for (const e of expenses) {
    const key = levelKey(e, parentId, lookup, hidden)
    if (key !== null) sums.set(key, (sums.get(key) ?? 0) + e.amountCents)
  }
  const total = [...sums.values()].reduce((a, b) => a + b, 0)
  const subs = parentId ? lookup.subcategoriesOf(parentId) : []
  const parent = parentId ? lookup.categoryById.get(parentId) : undefined

  const slices = [...sums].map(([key, cents]): Slice => {
    const share = total > 0 ? cents / total : 0
    if (parentId === null) {
      const category = lookup.categoryById.get(key)
      return {
        key,
        label: category?.name ?? copy.analysis.generali,
        color: categoryColor(category?.color),
        cents,
        share,
        drillId: lookup.subcategoriesOf(key).length > 0 ? key : null,
        target: { categoryId: key, subcategory: null },
      }
    }
    // Subcategories take the chart palette by their position, so a color
    // stays with its subcategory whatever the period or the amounts.
    const index = key === NO_SUB ? subs.length : subs.findIndex((s) => s.id === key)
    return {
      key,
      label: key === NO_SUB ? copy.analysis.noSubcategory : (lookup.categoryById.get(key)?.name ?? ''),
      color: slotColor(index),
      cents,
      share,
      drillId: null,
      target: { categoryId: parent?.id ?? parentId, subcategory: { id: key === NO_SUB ? null : key } },
    }
  })
  return slices.sort(bySizeThenName)
}

export function sliceTotal(slices: Slice[]): number {
  return slices.reduce((sum, s) => sum + s.cents, 0)
}

/**
 * At most `max` marks: the biggest max − 1 and one "Altre" with the rest.
 * Returns the marks and the keys that went into "Altre".
 */
export function foldSmall(slices: Slice[], max: number): { marks: Slice[]; folded: Set<string> } {
  if (slices.length <= max) return { marks: slices, folded: new Set() }
  const kept = slices.slice(0, max - 1)
  const rest = slices.slice(max - 1)
  const cents = sliceTotal(rest)
  const total = sliceTotal(slices)
  const other: Slice = {
    key: OTHER,
    label: copy.analysis.other,
    color: OTHER_COLOR,
    cents,
    share: total > 0 ? cents / total : 0,
    drillId: null,
    target: null,
  }
  return { marks: [...kept, other], folded: new Set(rest.map((s) => s.key)) }
}

// ---- Time axis -------------------------------------------------------------

export interface Bucket {
  /** First day of the bucket (clamped to the range). */
  from: Ymd
  to: Ymd
  /** Cents per slice key. */
  values: Map<string, number>
  total: number
}

function bucketStart(date: Ymd, granularity: Granularity): Ymd {
  if (granularity === 'day') return date
  if (granularity === 'week') return weekStart(date)
  return monthStart(date)
}

function nextBucket(start: Ymd, granularity: Granularity): Ymd {
  if (granularity === 'day') return addDaysYmd(start, 1)
  if (granularity === 'week') return addDaysYmd(start, 7)
  return addMonthsYmd(start, 1)
}

/** Empty buckets covering the range (the first and last may be partial). */
export function emptyBuckets(range: Range, granularity: Granularity): Bucket[] {
  const buckets: Bucket[] = []
  for (let start = bucketStart(range.from, granularity); start <= range.to; start = nextBucket(start, granularity)) {
    const end = addDaysYmd(nextBucket(start, granularity), -1)
    buckets.push({
      from: start < range.from ? range.from : start,
      to: end > range.to ? range.to : end,
      values: new Map(),
      total: 0,
    })
    if (buckets.length > 400) break
  }
  return buckets
}

/** Sums per bucket and per key; keyOf returns null for expenses to leave out. */
export function timeline(
  expenses: Expense[],
  range: Range,
  granularity: Granularity,
  keyOf: (expense: Expense) => string | null,
): Bucket[] {
  const buckets = emptyBuckets(range, granularity)
  const index = new Map(buckets.map((b, i) => [bucketStart(b.from, granularity), i]))
  for (const e of expenses) {
    if (e.date < range.from || e.date > range.to) continue
    const key = keyOf(e)
    if (key === null) continue
    const bucket = buckets[index.get(bucketStart(e.date, granularity)) ?? -1]
    if (!bucket) continue
    bucket.values.set(key, (bucket.values.get(key) ?? 0) + e.amountCents)
    bucket.total += e.amountCents
  }
  return buckets
}

/** Short axis label: "12" (day), "7 set" (week), "set" or "set 25" (month). */
export function bucketLabel(bucket: Bucket, granularity: Granularity, withYear: boolean): string {
  const date = fromYmd(bucket.from)
  if (granularity === 'day') return format(date, 'd', { locale: it })
  if (granularity === 'week') return format(date, 'd MMM', { locale: it })
  return format(date, withYear ? 'MMM yy' : 'MMM', { locale: it })
}

/** Long label for tooltips and the table: "sabato 12 set", "7–13 set", "settembre 2026". */
export function bucketTitle(bucket: Bucket, granularity: Granularity): string {
  const from = fromYmd(bucket.from)
  if (granularity === 'day') return format(from, 'EEEE d MMM', { locale: it })
  if (granularity === 'month') return format(from, 'MMMM yyyy', { locale: it })
  const to = fromYmd(bucket.to)
  const sameMonth = bucket.from.slice(0, 7) === bucket.to.slice(0, 7)
  return sameMonth
    ? `${format(from, 'd', { locale: it })}–${format(to, 'd MMM', { locale: it })}`
    : `${format(from, 'd MMM', { locale: it })} – ${format(to, 'd MMM', { locale: it })}`
}

/** Round axis ticks in cents from 0 to at least max: 0, 50 €, 100 €… (about 4 steps). */
export function niceTicks(maxCents: number, steps = 4): number[] {
  if (maxCents <= 0) return [0]
  const raw = maxCents / 100 / steps
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? 10 * magnitude
  const step = Math.max(1, nice) * 100
  const ticks: number[] = []
  for (let t = 0; t < maxCents + step; t += step) {
    ticks.push(t)
    if (t >= maxCents) break
  }
  return ticks
}
