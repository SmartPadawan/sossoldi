import { addDaysYmd, addMonthsYmd, daysBetween, monthStart, shiftMonthsClamped, type Ymd } from '../lib/dates'

export type AnalysisPeriod = 'thisMonth' | 'lastMonth' | 'last30' | 'last3Months' | 'thisYear' | 'custom'

export const ANALYSIS_PERIODS: readonly AnalysisPeriod[] = [
  'thisMonth',
  'lastMonth',
  'last30',
  'last3Months',
  'thisYear',
  'custom',
]

/** Inclusive date range. */
export interface Range {
  from: Ymd
  to: Ymd
}

/** The selected period, up to today for periods still running. */
export function analysisRange(period: AnalysisPeriod, today: Ymd, custom: Range): Range {
  const thisMonth = monthStart(today)
  switch (period) {
    case 'thisMonth':
      return { from: thisMonth, to: today }
    case 'lastMonth':
      return { from: addMonthsYmd(thisMonth, -1), to: addDaysYmd(thisMonth, -1) }
    case 'last30':
      return { from: addDaysYmd(today, -29), to: today }
    case 'last3Months':
      // Same definition as Movimenti: this month and the two before.
      return { from: addMonthsYmd(thisMonth, -2), to: today }
    case 'thisYear':
      return { from: `${today.slice(0, 4)}-01-01`, to: today }
    case 'custom':
      return custom.from <= custom.to ? custom : { from: custom.to, to: custom.from }
  }
}

/**
 * The period just before, of the same length. Calendar periods compare with
 * the same stretch of the previous month / quarter / year (1–26 sep with
 * 1–26 aug), so a month in progress is not measured against a full one.
 */
export function previousRange(period: AnalysisPeriod, range: Range): Range {
  switch (period) {
    case 'thisMonth':
      return { from: addMonthsYmd(range.from, -1), to: shiftMonthsClamped(range.to, -1) }
    case 'lastMonth':
      // A whole month against the whole month before.
      return { from: addMonthsYmd(range.from, -1), to: addDaysYmd(range.from, -1) }
    case 'last3Months':
      return { from: addMonthsYmd(range.from, -3), to: shiftMonthsClamped(range.to, -3) }
    case 'thisYear':
      return { from: addMonthsYmd(range.from, -12), to: shiftMonthsClamped(range.to, -12) }
    case 'last30':
    case 'custom': {
      const days = daysBetween(range.from, range.to) + 1
      return { from: addDaysYmd(range.from, -days), to: addDaysYmd(range.from, -1) }
    }
  }
}

export type Granularity = 'day' | 'week' | 'month'

/** Points on the time axis: days up to a month, weeks up to a quarter, then months. */
export function granularityFor(range: Range): Granularity {
  const days = daysBetween(range.from, range.to) + 1
  if (days <= 31) return 'day'
  if (days <= 92) return 'week'
  return 'month'
}
