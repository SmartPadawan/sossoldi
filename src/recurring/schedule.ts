/**
 * Due dates of recurring expenses. Pure functions on "YYYY-MM-DD" strings with
 * no dependencies, so the same logic can be copied as-is into Apps Script
 * (phase 8), which must generate exactly the same occurrences.
 *
 * Rules:
 * - Interval frequencies (every 1, 2, 3, 6, 12 months) count months from the
 *   month of the start date: bimonthly from March → March, May, July...
 * - "specificMonths" uses the ticked months (1–12) of every year.
 * - The day is dayOfMonth, or the last day when the month is shorter.
 * - Only dates between startDate and endDate (both included) count.
 */

export type FrequencyType = 'monthly' | 'bimonthly' | 'quarterly' | 'semiannual' | 'yearly' | 'specificMonths'

export interface Frequency {
  type: FrequencyType
  /** 1–31, clamped to the month length. */
  dayOfMonth: number
  /** 1–12, only for "specificMonths". */
  months?: number[]
}

export interface Schedule {
  frequency: Frequency
  startDate: string
  endDate: string | null
}

export const FREQUENCY_TYPES: readonly FrequencyType[] = [
  'monthly',
  'bimonthly',
  'quarterly',
  'semiannual',
  'yearly',
  'specificMonths',
]

const INTERVAL_MONTHS: Record<Exclude<FrequencyType, 'specificMonths'>, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
}

/** Safety net against endless loops on corrupted data (100 years). */
const MAX_MONTHS = 1200

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function ymd(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Month index since year 0 (for interval arithmetic). */
function monthIndex(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1
}

/** Calendar day after / before a date. */
export function shiftDay(date: string, days: number): string {
  const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + days))
  return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())
}

function monthMatches(schedule: Schedule, index: number): boolean {
  const { frequency } = schedule
  if (frequency.type === 'specificMonths') return (frequency.months ?? []).includes((index % 12) + 1)
  const offset = index - monthIndex(schedule.startDate)
  return offset >= 0 && offset % INTERVAL_MONTHS[frequency.type] === 0
}

function dueDateOfMonth(frequency: Frequency, index: number): string {
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  return ymd(year, month, Math.min(frequency.dayOfMonth, daysInMonth(year, month)))
}

function inRange(schedule: Schedule, date: string): boolean {
  return date >= schedule.startDate && (schedule.endDate === null || date <= schedule.endDate)
}

/** Due dates d with afterExclusive < d <= toInclusive, in order. */
export function occurrencesBetween(schedule: Schedule, afterExclusive: string, toInclusive: string): string[] {
  const first = afterExclusive >= schedule.startDate ? shiftDay(afterExclusive, 1) : schedule.startDate
  const last = schedule.endDate !== null && schedule.endDate < toInclusive ? schedule.endDate : toInclusive
  if (first > last) return []
  const dates: string[] = []
  const end = Math.min(monthIndex(last), monthIndex(first) + MAX_MONTHS)
  for (let index = monthIndex(first); index <= end; index++) {
    if (!monthMatches(schedule, index)) continue
    const date = dueDateOfMonth(schedule.frequency, index)
    if (date >= first && date <= last && inRange(schedule, date)) dates.push(date)
  }
  return dates
}

/** First due date on or after `from`, or null when there are no more. */
export function nextOccurrence(schedule: Schedule, from: string): string | null {
  const first = from > schedule.startDate ? from : schedule.startDate
  if (schedule.endDate !== null && first > schedule.endDate) return null
  // Every frequency repeats within 12 months: 13 covers a clamped first month.
  const start = monthIndex(first)
  for (let index = start; index <= start + 13; index++) {
    if (!monthMatches(schedule, index)) continue
    const date = dueDateOfMonth(schedule.frequency, index)
    if (date < first) continue
    return inRange(schedule, date) ? date : null
  }
  return null
}

/** Deterministic id of an occurrence: two phones always pick the same one. */
export function occurrenceId(recurringId: string, dueDate: string): string {
  return `rec_${recurringId}_${dueDate.replace(/-/g, '')}`
}
