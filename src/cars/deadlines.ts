import {
  CAR_DEADLINES,
  type Car,
  type CarDeadline,
  type CarDeadlines,
  type Category,
  type Expense,
} from '../data/types'
import { addDaysYmd, addMonthsYmd, daysBetween, nextMonthStart, type Ymd } from '../lib/dates'
import { normalizeText } from '../lib/text'
import { ownCarRelation } from './relation'

/**
 * Bollo, insurance, inspection and service of a car: the next due date is kept
 * on the car, and moves forward when their expense is written down. No
 * Firestore here.
 */

/** Warn this long before (Home and the car's page). */
export const SOON_DAYS = 30
export const SOON_KM = 1000
const YEAR = 12
/** Paid at most this long before its deadline. */
const PAID_AHEAD_DAYS = 31
/** Italian law: first inspection within 4 years of registration, then every 2, by the end of that month. */
const FIRST_INSPECTION = 48
const INSPECTION = 24

export const NO_DEADLINES: CarDeadlines = {
  registeredOn: null,
  tax: null,
  insurance: null,
  insuranceMonths: 12,
  insurer: '',
  inspection: null,
  service: null,
  serviceKm: null,
  serviceEveryMonths: null,
  serviceEveryKm: null,
}

function endOfMonth(day: Ymd): Ymd {
  return addDaysYmd(nextMonthStart(day), -1)
}

export interface Due {
  date: Ymd | null
  /** Service only. */
  km: number | null
}

export function dueOf(deadlines: CarDeadlines, kind: CarDeadline): Due {
  return { date: deadlines[kind], km: kind === 'service' ? deadlines.serviceKm : null }
}

/**
 * The next deadline once this one was paid or done that day (at those km).
 * Bollo and insurance keep their own cycle, however early or late they were
 * paid; inspection and service count from the day they were done. An old
 * expense written down afterwards doesn't move a deadline back.
 */
export function nextDue(deadlines: CarDeadlines, kind: CarDeadline, doneOn: Ymd, km: number | null): Due {
  const current = dueOf(deadlines, kind)
  if (kind === 'service') {
    const { serviceEveryMonths: months, serviceEveryKm: every } = deadlines
    const date = months === null ? null : addMonthsYmd(doneOn, months)
    if (date && current.date && date < current.date) return current
    return { date, km: every === null || km === null ? null : km + every }
  }
  if (kind === 'inspection') {
    const date = endOfMonth(addMonthsYmd(doneOn, INSPECTION))
    return { date: current.date && date < current.date ? current.date : date, km: null }
  }
  const months = kind === 'insurance' ? deadlines.insuranceMonths : YEAR
  const step = (day: Ymd) => (kind === 'tax' ? endOfMonth(addMonthsYmd(day, months)) : addMonthsYmd(day, months))
  if (!current.date) return { date: step(doneOn), km: null }
  // It paid for an earlier period.
  if (doneOn < addMonthsYmd(current.date, -months)) return current
  // Years went by without writing it down: this one paid for the deadline around that day.
  let date = step(current.date)
  while (daysBetween(doneOn, date) <= PAID_AHEAD_DAYS) date = step(date)
  return { date, km: null }
}

/** First inspection still to do, from the registration date: every one before today is taken as done. */
export function inspectionFrom(registeredOn: Ymd, today: Ymd): Ymd {
  let date = endOfMonth(addMonthsYmd(registeredOn, FIRST_INSPECTION))
  while (date < today) date = endOfMonth(addMonthsYmd(date, INSPECTION))
  return date
}

export interface DeadlineStatus {
  kind: CarDeadline
  due: Due
  /** Days to the closest of date and km (at the usual pace); negative = overdue. null = can't tell. */
  days: number | null
  /** Km left (service), negative = overdue. */
  kmLeft: number | null
  /** `days` comes from the km, not from the date. */
  estimated: boolean
  level: 'none' | 'ok' | 'soon' | 'overdue'
}

export function deadlineStatus(
  deadlines: CarDeadlines,
  kind: CarDeadline,
  today: Ymd,
  /** null when no reading is at hand. */
  odometer: { km: number; perMonth: number | null } | null,
): DeadlineStatus {
  const due = dueOf(deadlines, kind)
  const byDate = due.date ? daysBetween(today, due.date) : null
  const kmLeft = due.km !== null && odometer ? due.km - odometer.km : null
  const byKm = kmLeft !== null && odometer?.perMonth ? Math.round((kmLeft / odometer.perMonth) * (365.25 / 12)) : null
  const estimated = byKm !== null && (byDate === null || byKm < byDate)
  const days = estimated ? byKm : byDate
  const level =
    due.date === null && due.km === null
      ? 'none'
      : (byDate !== null && byDate < 0) || (kmLeft !== null && kmLeft < 0)
        ? 'overdue'
        : (days !== null && days <= SOON_DAYS) || (kmLeft !== null && kmLeft <= SOON_KM)
          ? 'soon'
          : 'ok'
  return { kind, due, days, kmLeft, estimated, level }
}

/** The most recent expense that paid for it. */
export function lastPayment(expenses: Expense[], carId: string, kind: CarDeadline): Expense | null {
  return expenses.reduce<Expense | null>(
    (last, e) =>
      e.carId === carId && e.carDeadline === kind && e.status === 'confirmed' && (!last || e.date > last.date)
        ? e
        : last,
    null,
  )
}

export interface CarAlert extends DeadlineStatus {
  car: Car
}

/** What needs attention on the cars in use, the most urgent first. */
export function carAlerts(
  cars: readonly Car[],
  today: Ymd,
  odometerOf: (car: Car) => { km: number; perMonth: number | null } | null,
): CarAlert[] {
  const urgency = (a: CarAlert) => (a.level === 'overdue' ? -100_000 : 0) + (a.days ?? 0)
  return cars
    .filter((car) => car.endDate === null)
    .flatMap((car) =>
      CAR_DEADLINES.map((kind) => ({ car, ...deadlineStatus(car.deadlines, kind, today, odometerOf(car)) })),
    )
    .filter((a) => a.level === 'soon' || a.level === 'overdue')
    .sort((a, b) => urgency(a) - urgency(b))
}

const WORDS: Record<CarDeadline, RegExp> = {
  tax: /\bbollo\b/,
  insurance: /(assicuraz|\brca?\b|\bpolizza\b)/,
  inspection: /\brevision/,
  service: /\btagliand/,
}

/** What the title (or the category's name) says the expense is; null when it says nothing, or two things. */
export function guessDeadline(title: string, categoryName: string): CarDeadline | null {
  for (const text of [title, categoryName].map(normalizeText)) {
    const found = CAR_DEADLINES.filter((kind) => WORDS[kind].test(text))
    if (found.length === 1) return found[0]
    if (found.length > 1) return null
  }
  return null
}

/** Where its expense usually goes: a category named after it, or the car maintenance one. */
export function deadlineCategory(
  kind: CarDeadline,
  categories: readonly Category[],
): { categoryId: string; subcategoryId: string | null } | null {
  const named = (test: RegExp) =>
    categories.find((c) => ownCarRelation(c) === 'car' && test.test(normalizeText(c.name)))
  const found = named(WORDS[kind]) ?? (kind === 'service' || kind === 'inspection' ? named(/manutenzion/) : undefined)
  if (!found) return null
  return found.parentId
    ? { categoryId: found.parentId, subcategoryId: found.id }
    : { categoryId: found.id, subcategoryId: null }
}
