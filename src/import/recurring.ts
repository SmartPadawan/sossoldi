import type { Expense, Recurring } from '../data/types'
import { daysBetween } from '../lib/dates'
import { normalizeText } from '../lib/text'
import type { FrequencyType } from '../recurring/schedule'
import type { Suggestion } from './merchants'
import { isAmazonOrderKey, type ImportRow } from './plan'
import type { MovementKind } from './parsers'

/**
 * Recurring expenses and the bank import (pure, like plan.ts):
 * - a bill "Da confermare" gets the real amount of its debit;
 * - a fixed one whose debit has a different amount is corrected (and,
 *   if wanted, the recurring expense too);
 * - a shop charged every month, not yet recurring, is proposed as one.
 */

/** Days between the due date and the bank debit. */
const DUE_WINDOW = 10

/** Movements that can pay a recurring expense (not PayPal lines, cash, top-ups). */
const PAYING: readonly MovementKind[] = ['debit', 'transfer', 'purchase', 'fee', 'person', 'creditCard']

export interface RecurringMatch {
  row: ImportRow
  occurrence: Expense
  recurring: Recurring | null
  /** confirm: a pending bill gets its amount; correct: a fixed one had another amount. */
  kind: 'confirm' | 'correct'
}

/** Too common to tell two things apart. */
const STOPWORDS = new Set(['per', 'del', 'dei', 'con', 'the', 'and', 'spa', 'srl', 'snc', 'sas', 'rata', 'conto', 'carta'])

/** Words of 3+ letters: "Gas casa Enel" → gas, casa, enel. */
function words(text: string): Set<string> {
  return new Set(
    normalizeText(text)
      .replace(/[^a-z ]+/g, ' ')
      .split(' ')
      .filter((w) => w.length >= 3 && !STOPWORDS.has(w)),
  )
}

function sharesWord(a: string, b: string): boolean {
  const left = words(a)
  return [...words(b)].some((w) => left.has(w))
}

function sameCategory(s: Suggestion | null, e: Pick<Expense, 'categoryId' | 'subcategoryId'>): boolean {
  if (!s || s.categoryId !== e.categoryId) return false
  // A recurring expense with a subcategory needs the same one.
  return e.subcategoryId === null || s.subcategoryId === e.subcategoryId
}

/** The bank row is (probably) this recurring expense: same name, or the category the shop goes into. */
function isSameThing(row: ImportRow, occurrence: Expense, suggestion: Suggestion | null): boolean {
  const names = `${row.title} ${row.key} ${row.movement.merchant}`
  return sharesWord(names, occurrence.title) || sameCategory(suggestion, occurrence)
}

/**
 * Pairs new bank rows with recurring occurrences around their due date:
 * pending ones (variable amount) are confirmed with the real amount, fixed
 * ones with another amount are corrected. The rows paired leave the import
 * (status "recurring"); an occurrence gets at most one row.
 */
export function matchRecurring(
  rows: ImportRow[],
  existing: readonly Expense[],
  recurring: readonly Recurring[],
  suggest: (row: ImportRow) => Suggestion | null,
): RecurringMatch[] {
  const byId = new Map(recurring.map((r) => [r.id, r]))
  const open = existing.filter(
    (e) => e.recurringId !== null && !e.importRef && (e.status === 'pending' || e.status === 'confirmed'),
  )
  const used = new Set<string>()
  const matches: RecurringMatch[] = []
  for (const row of rows) {
    if (row.status !== 'new' || !PAYING.includes(row.movement.kind)) continue
    const suggestion = suggest(row)
    const candidates = open
      .filter((e) => {
        if (used.has(e.id)) return false
        const due = e.postponedTo ?? e.dueDate ?? e.date
        if (Math.abs(daysBetween(due, row.movement.date)) > DUE_WINDOW) return false
        const ratio = row.movement.amountCents / e.amountCents
        // A bill can double in winter; a fixed amount changes a little.
        const plausible = e.status === 'pending' ? ratio >= 0.3 && ratio <= 3.5 : ratio >= 0.5 && ratio <= 2
        return plausible && isSameThing(row, e, suggestion)
      })
      .sort(
        (a, b) =>
          Math.abs(a.amountCents - row.movement.amountCents) - Math.abs(b.amountCents - row.movement.amountCents) ||
          Math.abs(daysBetween(a.date, row.movement.date)) - Math.abs(daysBetween(b.date, row.movement.date)),
      )
    const occurrence = candidates[0]
    if (!occurrence) continue
    used.add(occurrence.id)
    row.duplicateOf = occurrence.id
    if (occurrence.status === 'confirmed' && occurrence.amountCents === row.movement.amountCents) {
      // A fixed one, paid as expected (a few days after its due date).
      row.status = 'duplicate'
      continue
    }
    row.status = 'recurring'
    matches.push({
      row,
      occurrence,
      recurring: byId.get(occurrence.recurringId ?? '') ?? null,
      kind: occurrence.status === 'pending' ? 'confirm' : 'correct',
    })
  }
  return matches
}

/** A shop charged at regular intervals that is not a recurring expense yet. */
export interface RecurringProposal {
  key: string
  title: string
  frequency: Exclude<FrequencyType, 'specificMonths' | 'semiannual' | 'yearly'>
  dayOfMonth: number
  amountType: 'fixed' | 'variable'
  /** Fixed: the amount; variable: the last one, as the estimate. */
  amountCents: number
  /** How many times it was seen. */
  count: number
  /** First due date after the last one seen: the recurring expense starts there. */
  startDate: string
}

const GAPS: Record<number, RecurringProposal['frequency']> = { 1: 'monthly', 2: 'bimonthly', 3: 'quarterly' }

function monthIndex(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

function startAfter(last: string, months: number, day: number): string {
  const index = monthIndex(last) + months
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}-${String(month).padStart(2, '0')}-${String(Math.min(day, days)).padStart(2, '0')}`
}

/**
 * Shops charged once a month (or every 2 or 3 months) at least three times in
 * a row, with no recurring expense of the same name or category yet: the
 * phone bill, the life policy, the account fee. Amazon orders, shops with
 * several charges in a month and dismissed ones are left out.
 */
export function recurringProposals(
  rows: readonly ImportRow[],
  recurring: readonly Recurring[],
  suggest: (row: ImportRow) => Suggestion | null,
  dismissed: ReadonlySet<string> = new Set(),
): RecurringProposal[] {
  const byKey = new Map<string, ImportRow[]>()
  for (const row of rows) {
    // Rows paired with a recurring expense already have one.
    if (row.status === 'recurring' || row.status === 'off' || !PAYING.includes(row.movement.kind)) continue
    if (isAmazonOrderKey(row.key) || dismissed.has(row.key)) continue
    byKey.set(row.key, [...(byKey.get(row.key) ?? []), row])
  }
  const paired = new Set(rows.filter((r) => r.status === 'recurring').map((r) => r.key))
  const proposals: RecurringProposal[] = []
  for (const [key, list] of byKey) {
    if (list.length < 3 || paired.has(key)) continue
    const sorted = [...list].sort((a, b) => a.movement.date.localeCompare(b.movement.date))
    const months = sorted.map((r) => monthIndex(r.movement.date))
    if (new Set(months).size !== months.length) continue
    const gaps = months.slice(1).map((m, i) => m - months[i])
    const frequency = GAPS[gaps[0]]
    if (!frequency || gaps.some((g) => g !== gaps[0])) continue
    const amounts = sorted.map((r) => r.movement.amountCents)
    const fixed = amounts.every((a) => a === amounts[0])
    // Too irregular for a bill (e.g. a shop visited once a month by chance).
    if (!fixed && Math.max(...amounts) > 4 * Math.min(...amounts)) continue
    const suggestion = suggest(sorted[sorted.length - 1])
    const title = sorted[0].title
    const known = recurring.some(
      (r) =>
        sharesWord(`${title} ${key}`, r.title) ||
        (suggestion !== null && sameCategory(suggestion, r) && r.subcategoryId !== null),
    )
    if (known) continue
    const day = median(sorted.map((r) => Number(r.movement.date.slice(8, 10))))
    const last = sorted[sorted.length - 1].movement.date
    proposals.push({
      key,
      title,
      frequency,
      dayOfMonth: day,
      amountType: fixed ? 'fixed' : 'variable',
      amountCents: amounts[amounts.length - 1],
      count: sorted.length,
      startDate: startAfter(last, gaps[0], day),
    })
  }
  return proposals.sort((a, b) => b.amountCents - a.amountCents)
}
