import { describe, expect, it } from 'vitest'
import {
  carAlerts,
  deadlineCategory,
  deadlineStatus,
  guessDeadline,
  inspectionFrom,
  lastPayment,
  nextDue,
  NO_DEADLINES,
} from '../../src/cars/deadlines'
import { carDraftFrom, resolveDeadlineDraft } from '../../src/cars/draft'
import { formatDue, formatTimeLeft } from '../../src/cars/format'
import type { Car, CarDeadlines, Category, Expense } from '../../src/data/types'

const TODAY = '2026-12-22'
const set = (d: Partial<CarDeadlines>): CarDeadlines => ({ ...NO_DEADLINES, ...d })
const car = (d: Partial<CarDeadlines>, more: Partial<Car> = {}) =>
  ({ id: 'panda', name: 'Panda', endDate: null, deadlines: set(d), ...more }) as Car

describe('next deadline', () => {
  it('keeps the yearly cycle of the bollo, paid early or late', () => {
    const d = set({ tax: '2027-01-31' })
    expect(nextDue(d, 'tax', '2027-01-10', null).date).toBe('2028-01-31')
    expect(nextDue(d, 'tax', '2027-02-20', null).date).toBe('2028-01-31')
    // End of February, leap year included.
    expect(nextDue(set({ tax: '2027-02-28' }), 'tax', '2027-02-10', null).date).toBe('2028-02-29')
  })

  it('does not move for an older expense, and skips years nobody wrote down', () => {
    const d = set({ tax: '2027-01-31' })
    expect(nextDue(d, 'tax', '2025-01-15', null).date).toBe('2027-01-31')
    expect(nextDue(set({ tax: '2023-01-31' }), 'tax', '2026-01-15', null).date).toBe('2027-01-31')
  })

  it('renews the insurance every 6 or 12 months, same day', () => {
    expect(nextDue(set({ insurance: '2027-03-15' }), 'insurance', '2027-03-10', null).date).toBe('2028-03-15')
    expect(nextDue(set({ insurance: '2027-03-15', insuranceMonths: 6 }), 'insurance', '2027-03-10', null).date).toBe(
      '2027-09-15',
    )
    expect(nextDue(NO_DEADLINES, 'insurance', '2026-12-20', null).date).toBe('2027-12-20')
  })

  it('counts inspections from registration, then every two years to the end of the month', () => {
    expect(inspectionFrom('2024-05-10', TODAY)).toBe('2028-05-31')
    expect(inspectionFrom('2019-05-10', TODAY)).toBe('2027-05-31')
    expect(inspectionFrom('2018-12-03', TODAY)).toBe('2026-12-31')
    expect(nextDue(set({ inspection: '2027-05-31' }), 'inspection', '2027-04-12', null).date).toBe('2029-04-30')
    expect(nextDue(set({ inspection: '2027-05-31' }), 'inspection', '2023-04-12', null).date).toBe('2027-05-31')
  })

  it('counts the service from the day and the km it was done', () => {
    const d = set({ service: '2027-01-10', serviceKm: 60_000, serviceEveryMonths: 24, serviceEveryKm: 20_000 })
    expect(nextDue(d, 'service', '2026-12-20', 58_500)).toEqual({ date: '2028-12-20', km: 78_500 })
    expect(nextDue(d, 'service', '2026-12-20', null)).toEqual({ date: '2028-12-20', km: null })
    expect(nextDue(d, 'service', '2023-12-20', 20_000)).toEqual({ date: '2027-01-10', km: 60_000 })
    expect(nextDue(set({ service: '2027-01-10' }), 'service', '2026-12-20', 1)).toEqual({ date: null, km: null })
  })
})

describe('how long is left', () => {
  const status = (d: Partial<CarDeadlines>, odometer: { km: number; perMonth: number | null } | null = null) =>
    deadlineStatus(set(d), 'tax' in d ? 'tax' : 'service', TODAY, odometer)

  it('warns a month before, and when it is late', () => {
    expect(status({ tax: '2027-01-31' })).toMatchObject({ level: 'ok', days: 40 })
    expect(status({ tax: '2027-01-21' })).toMatchObject({ level: 'soon', days: 30 })
    expect(status({ tax: TODAY })).toMatchObject({ level: 'soon', days: 0 })
    expect(status({ tax: '2026-12-21' })).toMatchObject({ level: 'overdue', days: -1 })
    expect(status({ tax: null }).level).toBe('none')
  })

  it('takes what comes first between date and km', () => {
    const d = { service: '2027-06-30', serviceKm: 60_000 }
    expect(status(d, { km: 50_000, perMonth: 1000 })).toMatchObject({ level: 'ok', estimated: false, kmLeft: 10_000 })
    expect(status(d, { km: 57_000, perMonth: 1000 })).toMatchObject({ level: 'ok', estimated: true, days: 91 })
    expect(status(d, { km: 59_100, perMonth: 100 })).toMatchObject({ level: 'soon' })
    expect(status(d, { km: 60_200, perMonth: 1000 })).toMatchObject({ level: 'overdue', kmLeft: -200 })
    expect(status(d)).toMatchObject({ level: 'ok', kmLeft: null })
  })

  it('says it in words', () => {
    const say = (s: ReturnType<typeof status>) => `${formatDue(s.due)}, ${formatTimeLeft(s)}`
    expect(say(status({ tax: '2027-01-21' }))).toBe('Entro il 21 gen 2027, tra 30 giorni')
    expect(say(status({ tax: '2028-01-31' }))).toBe('Entro il 31 gen 2028, tra circa 13 mesi')
    expect(say(status({ tax: '2026-12-19' }))).toBe('Entro il 19 dic 2026, in ritardo di 3 giorni')
    expect(say(status({ service: '2027-06-30', serviceKm: 60_000 }, { km: 57_000, perMonth: 1000 }))).toBe(
      'Entro il 30 giu 2027 o a 60.000 km, mancano 3.000 km, circa 3 mesi al ritmo di adesso',
    )
    expect(say(status({ serviceKm: 60_000 }, { km: 60_200, perMonth: null }))).toBe('A 60.000 km, superati di 200 km')
  })

  it('lists the late ones first, and leaves out cars no longer used', () => {
    const alerts = carAlerts(
      [
        car({ tax: '2027-01-05', insurance: '2026-12-20', inspection: '2028-01-31' }),
        car({ tax: '2026-01-01' }, { id: 'old', endDate: '2026-02-01' }),
      ],
      TODAY,
      () => null,
    )
    expect(alerts.map((a) => a.kind)).toEqual(['insurance', 'tax'])
  })
})

describe('the expense that pays for it', () => {
  it('understands the title first, then the category', () => {
    expect(guessDeadline('Bollo Panda', 'Assicurazione e bollo')).toBe('tax')
    expect(guessDeadline('', 'Assicurazione e bollo')).toBeNull()
    expect(guessDeadline('Unipol', 'Assicurazione auto')).toBe('insurance')
    expect(guessDeadline('RC auto', 'Altro')).toBe('insurance')
    expect(guessDeadline('Revisione', 'Manutenzione auto')).toBe('inspection')
    expect(guessDeadline('Tagliando e revisione', 'Manutenzione auto')).toBeNull()
    expect(guessDeadline('Gomme', 'Manutenzione auto')).toBeNull()
  })

  const base = { relation: 'car' as const, title: 'Bollo', categoryName: '', date: TODAY, today: TODAY, expense: null }
  const resolve = (c: Car, more: object = {}, draft: object = {}) =>
    resolveDeadlineDraft({ ...carDraftFrom(null), ...draft }, { ...base, car: c, ...more })

  it('proposes the next date, which can be changed or emptied', () => {
    const c = car({ tax: '2027-01-31' })
    expect(resolve(c)).toMatchObject({ kind: 'tax', next: { date: '2028-01-31' } })
    expect(resolve(c, {}, { nextDate: '2028-02-29' }).next?.date).toBe('2028-02-29')
    expect(resolve(c, {}, { nextDate: null }).next?.date).toBeNull()
    expect(resolve(c, {}, { deadline: null })).toMatchObject({ kind: null, next: null })
  })

  it('does not start tracking from an old expense, nor for refuels and cars no longer used', () => {
    expect(resolve(car({}), { date: '2024-01-10' }).next?.date).toBeNull()
    expect(resolve(car({}), { relation: 'fuel' }).kind).toBeNull()
    expect(resolve(car({ tax: '2027-01-31' }, { endDate: '2026-12-01' })).next).toBeNull()
  })

  it('moves the deadline once, not at every edit', () => {
    const expense = { carDeadline: 'tax', carId: 'panda', odometerKm: null, refuel: null } as Expense
    const draft = carDraftFrom(expense)
    expect(resolveDeadlineDraft(draft, { ...base, car: car({ tax: '2028-01-31' }), expense })).toMatchObject({
      kind: 'tax',
      next: null,
    })
  })

  it('finds the last payment and the category to use', () => {
    const e = (date: string, more = {}) =>
      ({ id: date, date, carId: 'panda', carDeadline: 'tax', status: 'confirmed', ...more }) as Expense
    const list = [
      e('2025-01-10'),
      e('2026-01-12'),
      e('2026-06-01', { status: 'pending' }),
      e('2026-07-01', { carId: 'x' }),
    ]
    expect(lastPayment(list, 'panda', 'tax')?.date).toBe('2026-01-12')
    expect(lastPayment(list, 'panda', 'service')).toBeNull()
    const c = (id: string, name: string, parentId: string | null) => ({ id, name, parentId, car: null }) as Category
    const categories = [
      c('t', 'Trasporti', null),
      c('m', 'Manutenzione auto', 't'),
      c('a', 'Assicurazione e bollo', 't'),
      c('p', 'Polizza vita', null),
    ]
    expect(deadlineCategory('tax', categories)).toEqual({ categoryId: 't', subcategoryId: 'a' })
    expect(deadlineCategory('service', categories)).toEqual({ categoryId: 't', subcategoryId: 'm' })
    expect(deadlineCategory('tax', [categories[0]])).toBeNull()
  })
})
