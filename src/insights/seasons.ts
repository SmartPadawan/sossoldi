import { addDaysYmd, type Ymd } from '../lib/dates'

/**
 * Special days with their own greeting and save confirmations (texts in
 * src/copy/it.ts, `seasons`). Fixed dates, plus the ones that move with
 * Easter and Black Friday.
 */
export type Season =
  | 'capodanno'
  | 'epifania'
  | 'sanValentino'
  | 'carnevale'
  | 'ceneri'
  | 'festaPapa'
  | 'pesceAprile'
  | 'pasqua'
  | 'festaMamma'
  | 'imu'
  | 'sanGiovanni'
  | 'ferragosto'
  | 'scuola'
  | 'sanMichele'
  | 'scadenza730'
  | 'halloween'
  | 'blackFriday'
  | 'santaLucia'
  | 'santaLuciaPassata'
  | 'immacolata'
  | 'natale'
  | 'sanSilvestro'

const FIXED: Record<string, Season> = {
  '01-01': 'capodanno',
  '01-06': 'epifania',
  '02-14': 'sanValentino',
  '03-19': 'festaPapa',
  // The night of the tortelli (23) and the day after.
  '06-23': 'sanGiovanni',
  '06-24': 'sanGiovanni',
  '08-15': 'ferragosto',
  '09-29': 'sanMichele',
  // Last day to send the 730 tax return.
  '09-30': 'scadenza730',
  '10-31': 'halloween',
  '12-08': 'immacolata',
  // The days before Santa Lucia (13 December), when presents are bought in secret.
  '12-10': 'santaLucia',
  '12-11': 'santaLucia',
  '12-12': 'santaLucia',
  '12-13': 'santaLuciaPassata',
  '12-24': 'natale',
  '12-25': 'natale',
  '12-26': 'natale',
  '12-31': 'sanSilvestro',
}

/** Easter Sunday (Gregorian calendar, anonymous algorithm). */
export function easterSunday(year: number): Ymd {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** The Friday after the fourth Thursday of November. */
export function blackFriday(year: number): Ymd {
  const first = new Date(Date.UTC(year, 10, 1)).getUTCDay()
  const firstThursday = 1 + ((4 - first + 7) % 7)
  return `${year}-11-${String(firstThursday + 21 + 1).padStart(2, '0')}`
}

/** 0 = Sunday. */
function weekday(day: Ymd): number {
  return new Date(`${day}T00:00:00Z`).getUTCDay()
}

/** The day itself, or the Monday after when it falls on a weekend. */
function orMonday(day: Ymd): Ymd {
  const w = weekday(day)
  return w === 6 ? addDaysYmd(day, 2) : w === 0 ? addDaysYmd(day, 1) : day
}

/** Festa della mamma: the second Sunday of May. */
export function mothersDay(year: number): Ymd {
  const first = `${year}-05-01`
  return addDaysYmd(first, ((7 - weekday(first)) % 7) + 7)
}

export function seasonOf(today: Ymd): Season | null {
  const fixed = FIXED[today.slice(5)]
  if (fixed) return fixed
  const year = Number(today.slice(0, 4))
  const easter = easterSunday(year)
  if (today === easter || today === addDaysYmd(easter, 1)) return 'pasqua'
  // Martedì grasso: 47 days before Easter.
  if (today === addDaysYmd(easter, -47)) return 'carnevale'
  // Mercoledì delle Ceneri, the day after: Lent begins.
  if (today === addDaysYmd(easter, -46)) return 'ceneri'
  // After Easter, which can fall on the same day.
  if (today === `${year}-04-01`) return 'pesceAprile'
  if (today === mothersDay(year)) return 'festaMamma'
  // Down payment and balance; on a weekend the deadline moves to Monday.
  if (today === orMonday(`${year}-06-16`) || today === orMonday(`${year}-12-16`)) return 'imu'
  // First day of school: about mid September, it changes with the region.
  if (today === orMonday(`${year}-09-15`)) return 'scuola'
  if (today === blackFriday(year)) return 'blackFriday'
  return null
}
