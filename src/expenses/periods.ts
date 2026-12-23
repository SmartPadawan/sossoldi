import { addDaysYmd, addMonthsYmd, monthStart, type Ymd } from '../lib/dates'

export type PeriodKey = 'all' | 'thisMonth' | 'lastMonth' | 'last3Months' | 'thisYear' | 'custom'

export const PERIOD_KEYS: PeriodKey[] = ['all', 'thisMonth', 'lastMonth', 'last3Months', 'thisYear', 'custom']

/** Inclusive date range of a period (null = open end). */
export function periodRange(
  key: PeriodKey,
  today: Ymd,
  custom: { from: Ymd | null; to: Ymd | null },
): { from: Ymd | null; to: Ymd | null } {
  const thisMonth = monthStart(today)
  switch (key) {
    case 'all':
      return { from: null, to: null }
    case 'thisMonth':
      return { from: thisMonth, to: null }
    case 'lastMonth':
      return { from: addMonthsYmd(thisMonth, -1), to: addDaysYmd(thisMonth, -1) }
    case 'last3Months':
      return { from: addMonthsYmd(thisMonth, -2), to: null }
    case 'thisYear':
      return { from: `${today.slice(0, 4)}-01-01`, to: null }
    case 'custom':
      return custom
  }
}
