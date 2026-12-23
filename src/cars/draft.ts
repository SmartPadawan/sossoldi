import type { Car, CarDeadline, CarRelation, Expense, RefuelInfo } from '../data/types'
import { guessDeadline, nextDue, type Due } from './deadlines'
import { FUEL_ENERGIES, type Energy } from './fuels'
import {
  formatDecimal,
  formatKm,
  parseKm,
  parseThousandths,
  quantityFor,
  thousandthsToInput,
  unitPrice,
} from './numbers'

/** The car part of the expense sheet, as typed. */
export interface CarDraft {
  /** undefined = not touched: the house's only car, for a new car expense. */
  carId: string | null | undefined
  km: string
  energy: Energy | null
  /** Litres or price: one is typed, the other follows from the amount. */
  typed: 'quantity' | 'price'
  text: string
  full: boolean
  /** Bollo, insurance…; undefined = not touched: what the title or the category says. */
  deadline: CarDeadline | null | undefined
  /** Next due date and km, once changed by hand. */
  nextDate: string | null | undefined
  nextKm: string | undefined
}

export function carDraftFrom(expense: Expense | null, carId?: string | null, deadline?: CarDeadline | null): CarDraft {
  const quantity = expense?.refuel?.quantity ?? null
  return {
    carId: expense ? expense.carId : carId,
    km: expense?.odometerKm != null ? formatKm(expense.odometerKm) : '',
    energy: expense?.refuel?.energy ?? null,
    typed: 'quantity',
    text: quantity === null ? '' : thousandthsToInput(quantity),
    full: expense?.refuel?.full ?? true,
    deadline: expense ? expense.carDeadline : deadline,
    nextDate: undefined,
    nextKm: undefined,
  }
}

export interface ResolvedDeadline {
  kind: CarDeadline | null
  odometerKm: number | null
  kmInvalid: boolean
  /** The car's next deadline after this expense; null = leave it as it is. */
  next: Due | null
  nextKmText: string
  nextKmInvalid: boolean
}

/**
 * The deadline part of a car expense (not a refuel). The car's deadline moves
 * only when the expense starts paying for it, not at every later edit.
 */
export function resolveDeadlineDraft(
  draft: CarDraft,
  at: {
    car: Car
    relation: CarRelation
    title: string
    categoryName: string
    date: string
    today: string
    expense: Expense | null
  },
): ResolvedDeadline {
  const none = { odometerKm: null, kmInvalid: false, next: null, nextKmText: '', nextKmInvalid: false }
  if (at.relation === 'fuel') return { kind: null, ...none }
  const kind = draft.deadline === undefined ? guessDeadline(at.title, at.categoryName) : draft.deadline
  if (!kind) return { kind, ...none }
  const odometerKm = parseKm(draft.km)
  const kmInvalid = draft.km.trim() !== '' && odometerKm === null
  const already = at.expense?.carDeadline === kind && at.expense.carId === at.car.id
  if (already || at.car.endDate !== null) return { ...none, kind, odometerKm, kmInvalid }
  const suggested = nextDue(at.car.deadlines, kind, at.date, odometerKm)
  // An old expense, with nothing tracked yet: its next deadline has already gone by.
  if (suggested.date && suggested.date < at.today && at.car.deadlines[kind] === null) suggested.date = null
  const nextKmText = draft.nextKm ?? (suggested.km === null ? '' : formatKm(suggested.km))
  const km = parseKm(nextKmText)
  return {
    kind,
    odometerKm,
    kmInvalid,
    next: { date: draft.nextDate === undefined ? suggested.date : draft.nextDate, km },
    nextKmText,
    nextKmInvalid: nextKmText.trim() !== '' && km === null,
  }
}

/** The car a new expense gets by itself: the only one in use, when the category has to do with cars. */
export function defaultCarId(relation: CarRelation, cars: readonly Car[]): string | null {
  const inUse = cars.filter((c) => c.endDate === null)
  return relation !== 'none' && inUse.length === 1 ? inUse[0].id : null
}

export interface ResolvedCarDraft {
  carId: string | null
  odometerKm: number | null
  refuel: RefuelInfo | null
  /** What the two linked fields show. */
  quantityText: string
  priceText: string
  kmInvalid: boolean
  quantityInvalid: boolean
}

/** What the draft means for this category, car and amount. */
export function resolveCarDraft(
  draft: CarDraft,
  { relation, car, amountCents }: { relation: CarRelation; car: Car | undefined; amountCents: number | null },
): ResolvedCarDraft {
  const none = { quantityText: '', priceText: '', kmInvalid: false, quantityInvalid: false }
  if (!car) return { carId: null, odometerKm: null, refuel: null, ...none }
  if (relation !== 'fuel') return { carId: car.id, odometerKm: null, refuel: null, ...none }

  const odometerKm = parseKm(draft.km)
  const energies = FUEL_ENERGIES[car.fuel]
  const energy = draft.energy ?? energies[0]
  const value = parseThousandths(draft.text)
  let quantity: number | null = null
  let quantityText = ''
  let priceText = ''
  if (draft.typed === 'quantity') {
    quantity = value
    quantityText = draft.text
    if (value !== null && amountCents !== null) priceText = formatDecimal(unitPrice(amountCents, value), 3)
  } else {
    quantity = value !== null && amountCents !== null ? quantityFor(amountCents, value) : null
    priceText = draft.text
    if (quantity !== null) quantityText = formatDecimal(quantity / 1000, 2)
  }
  return {
    carId: car.id,
    odometerKm,
    refuel: { energy, quantity, full: draft.full },
    quantityText,
    priceText,
    kmInvalid: draft.km.trim() !== '' && odometerKm === null,
    quantityInvalid: draft.text.trim() !== '' && value === null,
  }
}
