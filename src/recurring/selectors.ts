import { copy, fill } from '../copy/it'
import type { Expense, Recurring } from '../data/types'
import { monthStart, nextMonthStart } from '../lib/dates'
import { billsOf } from './estimate'
import { nextOccurrence, occurrencesBetween, shiftDay, type Frequency } from './schedule'
import type { GenerationResult } from './generate'

/** When a pending occurrence shows up in "Da confermare". */
export function showsOn(expense: Expense): string {
  return expense.postponedTo ?? expense.dueDate ?? expense.date
}

/** Pending occurrences due by today, oldest first. */
export function toConfirm(pending: Expense[], today: string): Expense[] {
  return pending
    .filter((e) => e.status === 'pending' && showsOn(e) <= today)
    .sort((a, b) => showsOn(a).localeCompare(showsOn(b)) || a.title.localeCompare(b.title, 'it'))
}

/** An active recurring expense whose end date has passed. */
export function isEnded(rec: Recurring, today: string): boolean {
  return rec.endDate !== null && rec.endDate < today
}

export function nextDue(rec: Recurring, today: string): string | null {
  return rec.active ? nextOccurrence(rec, today) : null
}

export interface Upcoming {
  date: string
  recurring: Recurring
}

/** Due dates of active recurring expenses from today to today + days. */
export function upcoming(list: Recurring[], today: string, days: number): Upcoming[] {
  const until = shiftDay(today, days)
  return list
    .filter((r) => r.active)
    .flatMap((recurring) =>
      occurrencesBetween(recurring, shiftDay(today, -1), until).map((date) => ({ date, recurring })),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.recurring.title.localeCompare(b.recurring.title, 'it'))
}

const INTERVALS: Partial<Record<Frequency['type'], number>> = { bimonthly: 2, quarterly: 3, semiannual: 6 }

/** "Ogni mese, il 5" · "Ogni 3 mesi, il 10" · "Ogni anno, il 1 marzo" · "gen, mar, mag, il 31" */
export function describeFrequency(frequency: Frequency, startDate: string): string {
  const giorno = frequency.dayOfMonth
  switch (frequency.type) {
    case 'monthly':
      return fill(copy.recurring.everyMonth, { giorno })
    case 'yearly':
      return fill(copy.recurring.everyYear, {
        giorno,
        mese: copy.recurring.monthsLong[Number(startDate.slice(5, 7)) - 1],
      })
    case 'specificMonths': {
      const mesi = (frequency.months ?? []).map((m) => copy.recurring.monthsShort[m - 1]).join(', ')
      const text = fill(copy.recurring.inMonths, { mesi, giorno })
      return text.charAt(0).toUpperCase() + text.slice(1)
    }
    default:
      return fill(copy.recurring.everyMonths, { n: INTERVALS[frequency.type] ?? 1, giorno })
  }
}

/** Toast after the generator created something, or null. */
export function generationMessage(result: GenerationResult): string | null {
  const parts: string[] = []
  if (result.confirmed === 1) parts.push(copy.recurring.generatedConfirmedOne)
  if (result.confirmed > 1) parts.push(fill(copy.recurring.generatedConfirmedMany, { n: result.confirmed }))
  if (result.pending === 1) parts.push(copy.recurring.generatedPendingOne)
  if (result.pending > 1) parts.push(fill(copy.recurring.generatedPendingMany, { n: result.pending }))
  return parts.length ? parts.join(' ') : null
}

// ---- "Ancora in arrivo questo mese" (Home) ------------------------------------------

export interface Incoming {
  totalCents: number
  /** Biggest first: what is still due this month (recurring due after today, bills to confirm). */
  items: { title: string; cents: number; date: string }[]
}

/**
 * What this month still has to pay, already known: active recurring expenses
 * due after today (fixed amount, or the estimate) and this month's bills
 * "Da confermare" (not in the total yet). `isOut` leaves out the categories
 * "fuori dai totali".
 */
export function stillToCome(
  recurring: readonly Recurring[],
  pending: readonly Expense[],
  today: string,
  isOut: (link: { categoryId: string; subcategoryId: string | null }) => boolean = () => false,
): Incoming {
  const monthEnd = shiftDay(nextMonthStart(today), -1)
  const items: Incoming['items'] = []
  for (const rec of recurring) {
    if (!rec.active || isOut(rec)) continue
    for (const date of occurrencesBetween(rec, today, monthEnd)) items.push({ title: rec.title, cents: rec.amountCents, date })
  }
  for (const e of pending) {
    const date = showsOn(e)
    if (e.status !== 'pending' || e.date < monthStart(today) || date > monthEnd || isOut(e)) continue
    items.push({ title: e.title, cents: e.amountCents, date })
  }
  items.sort((a, b) => b.cents - a.cents || a.date.localeCompare(b.date))
  return { totalCents: items.reduce((sum, i) => sum + i.cents, 0), items }
}

/** "affitto, Unipol, luce" (the biggest, without repeats). */
export function incomingNames(incoming: Incoming, max = 3): string[] {
  return [...new Set(incoming.items.map((i) => i.title))].slice(0, max)
}

// ---- Calendar year cost (Altro › Spese ricorrenti) ------------------------------------

/**
 * What the recurring expenses really cost in `expenses` (their confirmed
 * occurrences, and the expenses with their title before they existed): per
 * recurring expense, each expense counted once.
 */
export function realCosts(recurring: readonly Recurring[], expenses: readonly Expense[]): Map<string, number> {
  const seen = new Set<string>()
  const costs = new Map<string, number>()
  // Linked occurrences first, so a title match never steals them.
  const ordered = [...recurring].sort((a, b) => a.title.localeCompare(b.title, 'it'))
  for (const pass of ['linked', 'title'] as const) {
    for (const rec of ordered) {
      for (const e of billsOf(rec, expenses)) {
        if (seen.has(e.id) || (pass === 'linked') !== (e.recurringId === rec.id)) continue
        seen.add(e.id)
        costs.set(rec.id, (costs.get(rec.id) ?? 0) + e.amountCents)
      }
    }
  }
  return costs
}

const TIMES_PER_YEAR: Record<Exclude<Frequency['type'], 'specificMonths'>, number> = {
  monthly: 12,
  bimonthly: 6,
  quarterly: 4,
  semiannual: 2,
  yearly: 1,
}

/**
 * Yearly cost from the recurring expense's own values only: amount (or
 * estimate) × times in a whole year. Start and end dates and real payments
 * don't count; a paused one counts 0.
 */
export function annualEstimate(rec: Recurring): number {
  if (!rec.active) return 0
  const times =
    rec.frequency.type === 'specificMonths' ? (rec.frequency.months ?? []).length : TIMES_PER_YEAR[rec.frequency.type]
  return rec.amountCents * times
}

/** What the recurring expenses really cost last calendar year; `expenses` must cover it. */
export function previousYearCosts(
  recurring: readonly Recurring[],
  expenses: readonly Expense[],
  today: string,
): { year: number; costs: Map<string, number>; total: number } {
  const year = Number(today.slice(0, 4)) - 1
  const costs = realCosts(
    recurring,
    expenses.filter((e) => e.date >= `${year}-01-01` && e.date <= `${year}-12-31`),
  )
  return { year, costs, total: [...costs.values()].reduce((a, b) => a + b, 0) }
}
