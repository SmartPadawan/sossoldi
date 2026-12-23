import { addDays, addMonths, differenceInCalendarDays, format, getDaysInMonth, isValid, startOfISOWeek } from 'date-fns'
import { it } from 'date-fns/locale'

/**
 * Calendar dates are "YYYY-MM-DD" strings in the Europe/Rome time zone, so
 * period filters are plain string comparisons. Date objects below are only
 * used for calendar math and formatting (local midnight, no time zone logic).
 */
export type Ymd = string

export const TIME_ZONE = 'Europe/Rome'

const ROME_YMD = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Calendar date in Rome for an instant (default: now). */
export function romeYmd(instant: Date = new Date()): Ymd {
  return ROME_YMD.format(instant)
}

export function todayRome(): Ymd {
  return romeYmd()
}

const YMD = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export function isYmd(value: string): boolean {
  return YMD.test(value) && isValid(fromYmd(value))
}

/**
 * By hand, not with date-fns' parser and formatter: every expense read goes
 * through here, thousands at a time.
 */
export function fromYmd(ymd: Ymd): Date {
  if (!YMD.test(ymd)) return new Date(NaN)
  const month = Number(ymd.slice(5, 7)) - 1
  const date = new Date(Number(ymd.slice(0, 4)), month, Number(ymd.slice(8, 10)))
  // "2026-02-30" would become 2 March.
  return date.getMonth() === month ? date : new Date(NaN)
}

export function toYmd(date: Date): Ymd {
  if (!isValid(date)) throw new RangeError('Invalid date')
  const two = (n: number) => String(n).padStart(2, '0')
  return `${String(date.getFullYear()).padStart(4, '0')}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function addDaysYmd(ymd: Ymd, days: number): Ymd {
  return toYmd(addDays(fromYmd(ymd), days))
}

export function monthStart(ymd: Ymd): Ymd {
  return `${ymd.slice(0, 7)}-01`
}

export function addMonthsYmd(ymd: Ymd, months: number): Ymd {
  return toYmd(addMonths(fromYmd(ymd), months))
}

/** First day of the month after the one containing ymd (exclusive end). */
export function nextMonthStart(ymd: Ymd): Ymd {
  return addMonthsYmd(monthStart(ymd), 1)
}

/** Same day in the previous month, clamped to its last day (31 mar → 28/29 feb). */
export function sameDayPreviousMonth(ymd: Ymd): Ymd {
  return shiftMonthsClamped(ymd, -1)
}

/** Same day `months` months away, clamped to that month's last day (31 mar -1 → 28/29 feb). */
export function shiftMonthsClamped(ymd: Ymd, months: number): Ymd {
  const target = addMonthsYmd(monthStart(ymd), months)
  const day = Math.min(Number(ymd.slice(8, 10)), getDaysInMonth(fromYmd(target)))
  return `${target.slice(0, 8)}${String(day).padStart(2, '0')}`
}

/** Calendar days from `from` to `to` (to − from). */
export function daysBetween(from: Ymd, to: Ymd): number {
  return differenceInCalendarDays(fromYmd(to), fromYmd(from))
}

/** Monday of the week containing ymd. */
export function weekStart(ymd: Ymd): Ymd {
  return toYmd(startOfISOWeek(fromYmd(ymd)))
}

/**
 * Start of the live expenses window: the previous month (Home comparison) and
 * at least the last 60 days (most used categories in the expense sheet).
 */
export function liveWindowStart(today: Ymd): Ymd {
  const previousMonth = addMonthsYmd(monthStart(today), -1)
  const sixtyDaysAgo = addDaysYmd(today, -60)
  return sixtyDaysAgo < previousMonth ? sixtyDaysAgo : previousMonth
}

/** "sabato 12 settembre" (with the year when it is not the current one). */
export function formatDayHeading(ymd: Ymd, today: Ymd = todayRome()): string {
  const pattern = ymd.slice(0, 4) === today.slice(0, 4) ? 'EEEE d MMMM' : 'EEEE d MMMM yyyy'
  return format(fromYmd(ymd), pattern, { locale: it })
}

/** "12 set 2026" */
export function formatShortDate(ymd: Ymd): string {
  return format(fromYmd(ymd), 'd MMM yyyy', { locale: it })
}

/** "12 set" (with the year when it is not the current one). */
export function formatDayMonth(ymd: Ymd, today: Ymd = todayRome()): string {
  const pattern = ymd.slice(0, 4) === today.slice(0, 4) ? 'd MMM' : 'd MMM yyyy'
  return format(fromYmd(ymd), pattern, { locale: it })
}

/** "settembre 2026" */
export function formatMonth(ymd: Ymd): string {
  return format(fromYmd(ymd), 'MMMM yyyy', { locale: it })
}

const ROME_DAY_MONTH = new Intl.DateTimeFormat('it-IT', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
})

/** "12/09" for an instant, in Rome time. */
export function formatDayMonthInstant(instant: Date): string {
  return ROME_DAY_MONTH.format(instant)
}
