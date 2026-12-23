import { compareNewestFirst, inTotals, isCounted, isOutOfTotals, sumCents } from '../data/selectors'
import type { Expense } from '../data/types'
import { shiftMonthsClamped, type Ymd } from '../lib/dates'
import { normalizeText } from '../lib/text'

/** The largest expenses listed. */
const TOP_EXPENSES = 5
/** A category moved "a lot" only from here up: small change is not news. */
const MIN_CHANGE_CENTS = 1000
/** A title comes back often from here up. */
const MIN_REPEATS = 3

export interface YearMonth {
  /** First day of the month. */
  month: Ymd
  cents: number
  /** Not over yet (or not even started): out of the average and of "lightest". */
  open: boolean
}

export interface YearCategory {
  categoryId: string
  cents: number
  /** 0..1 of the year's total. */
  share: number
  /** The year before, same days; null when it can't be compared. */
  previousCents: number | null
}

export interface CategoryChange {
  categoryId: string
  /** Positive: more than the year before. */
  cents: number
}

export interface YearRecap {
  year: number
  /** The year is still running: counted up to today. */
  ongoing: boolean
  totalCents: number
  count: number
  outOfTotalsCents: number
  /** First month with expenses, when the year doesn't start in January. */
  startsIn: Ymd | null
  /** The year before, up to the same day; `complete` = a month never left empty, so it can be compared. */
  previous: { totalCents: number; complete: boolean } | null
  /** Average of the months that are over and have expenses; null with fewer than two. */
  monthlyAverageCents: number | null
  months: YearMonth[]
  highest: YearMonth
  /** Among the months that are over; null with fewer than two. */
  lightest: YearMonth | null
  categories: YearCategory[]
  risen: CategoryChange | null
  fallen: CategoryChange | null
  topExpenses: Expense[]
  /** Event id → spent in the year, biggest first. */
  events: { eventId: string; cents: number; count: number }[]
  topDay: { date: Ymd; cents: number }
  /** The title written most often, recurring expenses aside. */
  topTitle: { title: string; count: number } | null
}

function monthKeys(year: number): Ymd[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}-01`)
}

function sumBy<K>(expenses: Expense[], key: (e: Expense) => K): Map<K, number> {
  const sums = new Map<K, number>()
  for (const e of expenses) sums.set(key(e), (sums.get(key(e)) ?? 0) + e.amountCents)
  return sums
}

function mostRepeated(expenses: Expense[]): { title: string; count: number } | null {
  const groups = new Map<string, { title: string; count: number }>()
  for (const e of [...expenses].sort(compareNewestFirst)) {
    const key = normalizeText(e.title)
    if (!key || e.recurringId) continue
    const group = groups.get(key)
    if (group) group.count++
    else groups.set(key, { title: e.title.trim(), count: 1 })
  }
  const best = [...groups.values()].sort((a, b) => b.count - a.count)[0]
  return best && best.count >= MIN_REPEATS ? best : null
}

/** Years that have something to tell, newest first. */
export function recapYears(expenses: Expense[], out: ReadonlySet<string>, today: Ymd): number[] {
  const years = new Set<number>()
  for (const e of inTotals(expenses, out)) {
    if (isCounted(e) && e.date <= today) years.add(Number(e.date.slice(0, 4)))
  }
  return [...years].sort((a, b) => b - a)
}

/** In January the year to look at is the one just ended. */
export function defaultRecapYear(years: readonly number[], today: Ymd): number | null {
  const current = Number(today.slice(0, 4))
  const wanted = today.slice(5, 7) === '01' ? current - 1 : current
  return years.includes(wanted) ? wanted : (years[0] ?? null)
}

/**
 * How a year went. `expenses` must cover it and the year before; the same rules
 * as everywhere else: confirmed only, "fuori dai totali" apart.
 * `mainCategory` maps deleted categories to the one that stands for them.
 */
export function yearRecap(
  expenses: Expense[],
  year: number,
  today: Ymd,
  out: ReadonlySet<string>,
  mainCategory: (id: string) => string = (id) => id,
): YearRecap | null {
  const ongoing = Number(today.slice(0, 4)) === year
  const last = ongoing ? today : `${year}-12-31`
  const between = (from: Ymd, to: Ymd) => expenses.filter((e) => isCounted(e) && e.date >= from && e.date <= to)

  const everything = between(`${year}-01-01`, last)
  const current = inTotals(everything, out)
  if (current.length === 0) return null
  const totalCents = sumCents(current)

  const perMonth = sumBy(current, (e) => `${e.date.slice(0, 7)}-01`)
  const thisMonth = `${today.slice(0, 7)}-01`
  const months = monthKeys(year).map((month) => ({ month, cents: perMonth.get(month) ?? 0, open: month >= thisMonth }))
  const over = months.filter((m) => !m.open && m.cents > 0)
  const first = months.find((m) => perMonth.has(m.month))
  const highest = months.reduce((best, m) => (m.cents > best.cents ? m : best))
  const lightest = over.length > 1 ? over.reduce((best, m) => (m.cents < best.cents ? m : best)) : null

  const previousLast = shiftMonthsClamped(last, -12)
  const before = inTotals(between(`${year - 1}-01-01`, previousLast), out)
  const monthsBefore = new Set(before.map((e) => e.date.slice(0, 7)))
  // The month in progress may still be empty the year before at this day: it doesn't count as a hole.
  const complete = monthKeys(year - 1)
    .map((m) => m.slice(0, 7))
    .filter((m) => m < previousLast.slice(0, 7) || !ongoing)
    .every((m) => monthsBefore.has(m))
  const previous = before.length > 0 ? { totalCents: sumCents(before), complete } : null

  const perCategory = sumBy(current, (e) => mainCategory(e.categoryId))
  const perCategoryBefore = previous?.complete ? sumBy(before, (e) => mainCategory(e.categoryId)) : null
  const categories = [...perCategory]
    .sort((a, b) => b[1] - a[1])
    .map(([categoryId, cents]) => ({
      categoryId,
      cents,
      share: totalCents > 0 ? cents / totalCents : 0,
      previousCents: perCategoryBefore ? (perCategoryBefore.get(categoryId) ?? 0) : null,
    }))
  const changes = perCategoryBefore
    ? [...new Set([...perCategory.keys(), ...perCategoryBefore.keys()])]
        .map((id) => ({ categoryId: id, cents: (perCategory.get(id) ?? 0) - (perCategoryBefore.get(id) ?? 0) }))
        .sort((a, b) => b.cents - a.cents)
    : []
  const up = changes[0]
  const down = changes[changes.length - 1]

  const withEvent = current.filter((e) => e.eventId)
  const eventCounts = new Map<string, number>()
  for (const e of withEvent) eventCounts.set(e.eventId!, (eventCounts.get(e.eventId!) ?? 0) + 1)

  const [topDate, topDateCents] = [...sumBy(current, (e) => e.date)].reduce((best, d) => (d[1] > best[1] ? d : best))

  return {
    year,
    ongoing,
    totalCents,
    count: current.length,
    outOfTotalsCents: sumCents(everything.filter((e) => isOutOfTotals(e, out))),
    startsIn: first && !first.month.endsWith('-01-01') ? first.month : null,
    previous,
    monthlyAverageCents: over.length > 1 ? Math.round(over.reduce((t, m) => t + m.cents, 0) / over.length) : null,
    months,
    highest,
    lightest: lightest === highest ? null : lightest,
    categories,
    risen: up && up.cents >= MIN_CHANGE_CENTS ? up : null,
    fallen: down && down.cents <= -MIN_CHANGE_CENTS ? down : null,
    topExpenses: [...current]
      .sort((a, b) => b.amountCents - a.amountCents || compareNewestFirst(a, b))
      .slice(0, TOP_EXPENSES),
    events: [...sumBy(withEvent, (e) => e.eventId!)]
      .map(([eventId, cents]) => ({ eventId, cents, count: eventCounts.get(eventId) ?? 0 }))
      .sort((a, b) => b.cents - a.cents),
    topDay: { date: topDate, cents: topDateCents },
    topTitle: mostRepeated(current),
  }
}
