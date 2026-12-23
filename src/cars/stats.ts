import { isCounted } from '../data/selectors'
import type { Car, Expense } from '../data/types'
import { daysBetween, type Ymd } from '../lib/dates'
import { FUEL_ENERGIES, type Energy } from './fuels'

/**
 * Numbers of one car, from its linked expenses.
 *
 * Consumption is measured from full tank to full tank: the fuel put in after
 * a full tank, up to and including the next one, is what those km burned.
 * Partial refuels in between add up. A refuel saved without its litres makes
 * that stretch unknown (better no number than a too good one); the next full
 * tank starts again.
 */

export interface Refuel {
  expense: Expense
  energy: Energy
  km: number | null
  /** Thousandths of l / kg / kWh. */
  quantity: number | null
  full: boolean
  /** Units per 100 km since the previous full tank, when this one closes a measurable stretch. */
  per100: number | null
  /** The day of that previous full tank. */
  since: Ymd | null
}

export interface EnergyStats {
  energy: Energy
  refuels: number
  /** Units (l, kg, kWh) per 100 km over every measured stretch; null = not enough data yet. */
  per100: number | null
  /** Km covered by those stretches. */
  measuredKm: number
  /** € per unit: last refuel, and average over all. */
  lastPrice: number | null
  averagePrice: number | null
}

export interface CarStats {
  /** Oldest first. */
  refuels: Refuel[]
  energies: EnergyStats[]
  /** Highest reading known. */
  currentKm: number
  /** Km since the car was added. */
  drivenKm: number
  /** Average per month (30,4 days), null before two weeks. */
  kmPerMonth: number | null
  totalCents: number
  thisYearCents: number
  /** Cents per km since the car was added, null before 100 km. */
  centsPerKm: number | null
  bySubcategory: { categoryId: string; subcategoryId: string | null; cents: number }[]
}

const MIN_DAYS = 14
const MIN_KM = 100

/** Oldest first; on the same day the odometer decides, then the time it was written. */
function oldestFirst(a: Expense, b: Expense): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  if (a.odometerKm !== null && b.odometerKm !== null && a.odometerKm !== b.odometerKm)
    return a.odometerKm - b.odometerKm
  return (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)
}

function measure(list: Refuel[]): { stretches: { km: number; quantity: number }[] } {
  const stretches: { km: number; quantity: number }[] = []
  let start: { km: number; date: Ymd } | null = null
  let burned = 0
  let known = true
  for (const refuel of list) {
    if (refuel.quantity === null) known = false
    else burned += refuel.quantity
    if (!refuel.full || refuel.km === null) continue
    if (start !== null && known && refuel.km > start.km) {
      const km = refuel.km - start.km
      stretches.push({ km, quantity: burned })
      refuel.per100 = burned / 10 / km
      refuel.since = start.date
    }
    start = { km: refuel.km, date: refuel.expense.date }
    burned = 0
    known = true
  }
  return { stretches }
}

/**
 * @param expenses  linked to this car, any status
 * @param isFuel    whether the expense's category is a refuel (some may be linked without km and litres)
 */
export function carStats(car: Car, expenses: Expense[], isFuel: (expense: Expense) => boolean, today: Ymd): CarStats {
  const counted = expenses.filter((e) => e.carId === car.id && isCounted(e)).sort(oldestFirst)
  const mainEnergy = FUEL_ENERGIES[car.fuel][0]

  const refuels: Refuel[] = counted
    .filter((e) => e.refuel !== null || isFuel(e))
    .map((expense) => ({
      expense,
      energy: expense.refuel?.energy ?? mainEnergy,
      km: expense.odometerKm,
      quantity: expense.refuel?.quantity ?? null,
      full: expense.refuel?.full ?? false,
      per100: null,
      since: null,
    }))

  const order = [...new Set([...FUEL_ENERGIES[car.fuel], ...refuels.map((r) => r.energy)])]
  const energies = order.map((energy): EnergyStats => {
    const list = refuels.filter((r) => r.energy === energy)
    const { stretches } = measure(list)
    const measuredKm = stretches.reduce((sum, s) => sum + s.km, 0)
    const burned = stretches.reduce((sum, s) => sum + s.quantity, 0)
    const priced = list.filter((r): r is Refuel & { quantity: number } => r.quantity !== null)
    const quantity = priced.reduce((sum, r) => sum + r.quantity, 0)
    const cents = priced.reduce((sum, r) => sum + r.expense.amountCents, 0)
    const last = priced.at(-1)
    return {
      energy,
      refuels: list.length,
      per100: measuredKm > 0 ? burned / 10 / measuredKm : null,
      measuredKm,
      lastPrice: last ? (last.expense.amountCents * 10) / last.quantity : null,
      averagePrice: quantity > 0 ? (cents * 10) / quantity : null,
    }
  })

  const currentKm = Math.max(car.initialKm, car.endKm ?? 0, ...counted.map((e) => e.odometerKm ?? 0))
  const drivenKm = currentKm - car.initialKm
  // Up to the last reading: km driven since then aren't known yet.
  const lastReading = counted.reduce(
    (date, e) => (e.odometerKm !== null && e.date > date ? e.date : date),
    car.startDate,
  )
  const until = car.endDate && car.endKm !== null ? car.endDate : lastReading
  const days = daysBetween(car.startDate, until)

  const since = counted.filter((e) => e.date >= car.startDate).reduce((sum, e) => sum + e.amountCents, 0)
  const groups = new Map<string, CarStats['bySubcategory'][number]>()
  for (const e of counted) {
    const key = `${e.categoryId}|${e.subcategoryId ?? ''}`
    const group = groups.get(key) ?? { categoryId: e.categoryId, subcategoryId: e.subcategoryId, cents: 0 }
    group.cents += e.amountCents
    groups.set(key, group)
  }

  return {
    refuels,
    energies,
    currentKm,
    drivenKm,
    kmPerMonth: days >= MIN_DAYS && drivenKm > 0 ? (drivenKm / days) * (365.25 / 12) : null,
    totalCents: counted.reduce((sum, e) => sum + e.amountCents, 0),
    thisYearCents: counted
      .filter((e) => e.date.slice(0, 4) === today.slice(0, 4))
      .reduce((sum, e) => sum + e.amountCents, 0),
    centsPerKm: drivenKm >= MIN_KM ? since / drivenKm : null,
    bySubcategory: [...groups.values()].sort((a, b) => b.cents - a.cents),
  }
}

/** Refuels that don't help the consumption yet: no km, or no litres. */
export function incompleteRefuels(stats: CarStats): Refuel[] {
  return stats.refuels.filter((r) => r.km === null || r.quantity === null)
}

/** Highest reading of the car up to a date, among the expenses at hand. */
export function lastKmBefore(car: Car, expenses: Expense[], date: Ymd, exceptId: string | null): number {
  return expenses.reduce(
    (max, e) =>
      e.carId === car.id && e.id !== exceptId && e.date <= date && e.odometerKm !== null
        ? Math.max(max, e.odometerKm)
        : max,
    date >= car.startDate ? car.initialKm : 0,
  )
}

export type KmCheck = 'ok' | 'lower' | 'jump'
const JUMP_KM = 10_000

/** Typos: fewer km than last time, or far too many. */
export function checkKm(km: number | null, last: number): KmCheck {
  if (km === null || last === 0) return 'ok'
  if (km < last) return 'lower'
  return km - last > JUMP_KM ? 'jump' : 'ok'
}
