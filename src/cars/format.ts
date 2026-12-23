import { copy, fill } from '../copy/it'
import { formatShortDate } from '../lib/dates'
import type { DeadlineStatus, Due } from './deadlines'
import { ENERGY_UNIT, type Energy } from './fuels'
import { formatDecimal, formatKm } from './numbers'

/**
 * Consumption as people say it: km per litre (or kilo) for fuels, kWh per
 * 100 km for electricity. `per100` = units per 100 km.
 */
export function consumptionValue(per100: number, energy: Energy): number {
  return energy === 'electricity' ? per100 : 100 / per100
}

export function consumptionUnit(energy: Energy): string {
  const unit = ENERGY_UNIT[energy]
  return energy === 'electricity' ? copy.cars.unitPer100[unit] : copy.cars.kmPerUnit[unit]
}

/** "15,4 km/l", "16,2 kWh/100 km" */
export function formatConsumption(per100: number, energy: Energy): string {
  return `${formatDecimal(consumptionValue(per100, energy), 1)} ${consumptionUnit(energy)}`
}

/** The same the other way round: "6,5 l/100 km", "6,2 km/kWh". */
export function formatConsumptionOther(per100: number, energy: Energy): string {
  const unit = ENERGY_UNIT[energy]
  return energy === 'electricity'
    ? `${formatDecimal(100 / per100, 1)} ${copy.cars.kmPerUnit[unit]}`
    : `${formatDecimal(per100, 1)} ${copy.cars.unitPer100[unit]}`
}

/** "1,789 €/l" */
export function formatUnitPrice(price: number, energy: Energy): string {
  return `${formatDecimal(price, 3)} ${copy.cars.priceUnit[ENERGY_UNIT[energy]]}`
}

/** 38520 → "38,52 l" */
export function formatQuantity(quantity: number, energy: Energy): string {
  return `${formatDecimal(quantity / 1000, 2)} ${copy.cars.unit[ENERGY_UNIT[energy]]}`
}

/** "Entro il 31 gen 2027", "Entro il 1 mar 2027 o a 60.000 km", "A 60.000 km" */
export function formatDue({ date, km }: Due): string {
  if (!date) return km === null ? copy.cars.deadlineNone : fill(copy.cars.dueKmOnly, { km: formatKm(km) })
  const byDate = fill(copy.cars.dueOn, { data: formatShortDate(date) })
  return km === null ? byDate : fill(copy.cars.dueOr, { data: byDate, km: fill(copy.cars.dueKm, { km: formatKm(km) }) })
}

/** Beyond this, days say little. */
const MONTHS_FROM = 60
const toMonths = (days: number) => Math.round(days / (365.25 / 12))

/** How long is left: "tra 23 giorni", "mancano 800 km, circa 20 giorni al ritmo di adesso", "scaduto ieri". */
export function formatTimeLeft({ due, days, kmLeft, estimated }: DeadlineStatus): string {
  const c = copy.cars
  if (kmLeft !== null && kmLeft < 0) return fill(c.overdueKm, { km: formatKm(-kmLeft) })
  if (days === null || estimated) {
    if (kmLeft === null) return ''
    const left = fill(c.kmLeft, { km: formatKm(kmLeft) })
    return days === null
      ? left
      : `${left}, ${fill(days > MONTHS_FROM ? c.estimatedMonths : c.estimatedDays, { n: days > MONTHS_FROM ? toMonths(days) : days })}`
  }
  if (!due.date) return ''
  if (days < 0) return days === -1 ? c.overdueOneDay : fill(c.overdueDays, { n: -days })
  return days === 0
    ? c.dueToday
    : days === 1
      ? c.inOneDay
      : days > MONTHS_FROM
        ? fill(c.inMonths, { n: toMonths(days) })
        : fill(c.inDays, { n: days })
}
