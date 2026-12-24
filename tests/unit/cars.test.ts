import { describe, expect, it } from 'vitest'
import { NO_DEADLINES } from '../../src/cars/deadlines'
import { carDraftFrom, defaultCarId, resolveCarDraft } from '../../src/cars/draft'
import { formatConsumption, formatConsumptionOther } from '../../src/cars/format'
import type { CarFuel, Energy } from '../../src/cars/fuels'
import { parseKm, parseThousandths, quantityFor, unitPrice } from '../../src/cars/numbers'
import { carRelationOf, ownCarRelation } from '../../src/cars/relation'
import { carStats, checkKm, incompleteRefuels, lastKmBefore } from '../../src/cars/stats'
import { parseBackup, planRestore } from '../../src/data/restorePlan'
import { SEED_CATEGORIES } from '../../src/data/seed'
import type { Car, Category, Expense } from '../../src/data/types'
import { shortcutExpense } from '../../src/shortcuts/apply'

function car(overrides: Partial<Car> = {}): Car {
  return {
    id: 'panda',
    name: 'Panda',
    icon: 'Car',
    color: 'sky',
    fuel: 'petrol' as CarFuel,
    plate: '',
    initialKm: 10_000,
    startDate: '2026-01-01',
    endDate: null,
    endKm: null,
    documents: { registrationFront: null, registrationBack: null, insurance: null },
    deadlines: NO_DEADLINES,
    createdBy: 'anna',
    createdAt: null,
    ...overrides,
  }
}

let n = 0
function expense(date: string, cents: number, overrides: Partial<Expense> = {}): Expense {
  n += 1
  return {
    id: `e${n}`,
    title: '',
    amountCents: cents,
    date,
    categoryId: 'trasporti',
    subcategoryId: 'manutenzione',
    note: '',
    receipt: null,
    receiptPending: false,
    hasReceipt: false,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    eventId: null,
    deductible: null,
    warrantyUntil: null,
    importRef: null,
    carId: 'panda',
    odometerKm: null,
    refuel: null,
    carDeadline: null,
    createdBy: 'anna',
    createdAt: null,
    updatedBy: 'anna',
    updatedAt: null,
    pendingSync: false,
    ...overrides,
  }
}

function refuel(
  date: string,
  cents: number,
  km: number | null,
  litres: number | null,
  full = true,
  energy: Energy = 'petrol',
) {
  return expense(date, cents, {
    subcategoryId: 'carburante',
    odometerKm: km,
    refuel: { energy, quantity: litres === null ? null : Math.round(litres * 1000), full },
  })
}

const isFuel = (e: Expense) => e.subcategoryId === 'carburante'
const TODAY = '2026-12-22'

describe('carStats', () => {
  it('measures from full tank to full tank, adding the partial refuels in between', () => {
    const stats = carStats(
      car(),
      [
        // The litres of the first full tank burned before we were counting.
        refuel('2026-01-02', 6000, 10_100, 35),
        refuel('2026-01-10', 2000, 10_300, 10, false),
        refuel('2026-01-20', 5000, 10_600, 20),
        refuel('2026-02-01', 5000, 11_100, 25),
      ],
      isFuel,
      TODAY,
    )
    expect(stats.refuels.map((r) => r.per100)).toEqual([null, null, 6, 5])
    expect(stats.refuels[2].since).toBe('2026-01-02')
    const [petrol] = stats.energies
    // 55 litres over 1000 km, not the average of the two stretches.
    expect(petrol).toMatchObject({ per100: 5.5, measuredKm: 1000, refuels: 4 })
    expect(petrol.lastPrice).toBeCloseTo(2)
    expect(petrol.averagePrice).toBeCloseTo(180 / 90)
  })

  it('gives no number for a stretch with missing litres, then starts again', () => {
    const list = [
      refuel('2026-01-02', 6000, 10_100, 35),
      refuel('2026-01-10', 2000, null, null, false),
      refuel('2026-01-20', 5000, 10_600, 20),
      refuel('2026-02-01', 5000, 11_100, 25),
    ]
    const stats = carStats(car(), list, isFuel, TODAY)
    expect(stats.refuels.map((r) => r.per100)).toEqual([null, null, null, 5])
    expect(incompleteRefuels(stats)).toHaveLength(1)
    // A fuel expense linked later, with nothing written, counts as missing too.
    list[1] = expense('2026-01-10', 2000, { subcategoryId: 'carburante' })
    expect(carStats(car(), list, isFuel, TODAY).refuels.map((r) => r.per100)).toEqual([null, null, null, 5])
  })

  it('ignores a stretch whose km go backwards', () => {
    const stats = carStats(
      car(),
      [refuel('2026-01-02', 6000, 10_500, 35), refuel('2026-01-20', 5000, 10_050, 20)],
      isFuel,
      TODAY,
    )
    expect(stats.energies[0].per100).toBeNull()
  })

  it('keeps the two fuels of a bi-fuel car apart', () => {
    const stats = carStats(
      car({ fuel: 'plugin' }),
      [
        refuel('2026-01-02', 1000, 10_000, 30, true, 'electricity'),
        refuel('2026-01-03', 5000, 10_050, 30, true, 'petrol'),
        refuel('2026-01-05', 1000, 10_200, 30, true, 'electricity'),
        refuel('2026-02-03', 5000, 11_050, 30, true, 'petrol'),
      ],
      isFuel,
      TODAY,
    )
    expect(stats.energies.map((e) => [e.energy, e.per100])).toEqual([
      ['petrol', 3],
      ['electricity', 15],
    ])
  })

  it('adds up distance and costs, leaving out pending expenses and other cars', () => {
    const stats = carStats(
      car(),
      [
        refuel('2026-03-02', 6000, 12_000, 40),
        expense('2026-03-02', 4000),
        expense('2025-06-01', 50_000),
        expense('2026-03-02', 99_999, { status: 'pending' }),
        expense('2026-03-02', 99_999, { carId: 'altra' }),
      ],
      isFuel,
      TODAY,
    )
    expect(stats).toMatchObject({ currentKm: 12_000, drivenKm: 2000, totalCents: 60_000, thisYearCents: 10_000 })
    // Before the car was added there are no km to divide by.
    expect(stats.centsPerKm).toBe(5)
    expect(stats.kmPerMonth).toBeCloseTo((2000 / 60) * (365.25 / 12))
    expect(stats.bySubcategory[0]).toMatchObject({ subcategoryId: 'manutenzione', cents: 54_000 })
  })

  it('closes the accounts of a concluded car on its last km', () => {
    const ended = car({ endDate: '2026-07-01', endKm: 20_000 })
    const stats = carStats(ended, [refuel('2026-03-02', 6000, 12_000, 40)], isFuel, TODAY)
    expect(stats.drivenKm).toBe(10_000)
    expect(stats.kmPerMonth).toBeCloseTo((10_000 / 181) * (365.25 / 12))
  })

  it('has nothing to say about a car just added', () => {
    const stats = carStats(car(), [], isFuel, TODAY)
    expect(stats).toMatchObject({ currentKm: 10_000, drivenKm: 0, kmPerMonth: null, centsPerKm: null, totalCents: 0 })
    expect(stats.energies).toHaveLength(1)
  })
})

describe('km checks', () => {
  it('compares with the highest reading up to that day', () => {
    const list = [refuel('2026-01-02', 1, 10_500, 1), refuel('2026-03-02', 1, 12_000, 1)]
    expect(lastKmBefore(car(), list, '2026-02-01', null)).toBe(10_500)
    expect(lastKmBefore(car(), list, '2026-04-01', null)).toBe(12_000)
    expect(lastKmBefore(car(), list, '2026-04-01', list[1].id)).toBe(10_500)
    expect(lastKmBefore(car(), [], '2025-12-01', null)).toBe(0)
  })

  it('flags typos', () => {
    expect(checkKm(12_100, 12_000)).toBe('ok')
    expect(checkKm(1210, 12_000)).toBe('lower')
    expect(checkKm(121_000, 12_000)).toBe('jump')
    expect(checkKm(null, 12_000)).toBe('ok')
  })
})

describe('typed numbers', () => {
  it('reads km with or without separators', () => {
    expect(['45.230', '45 230', '45230 km', '0'].map(parseKm)).toEqual([45230, 45230, 45230, 0])
    expect(['', 'tanti', '-3', '99999999'].map(parseKm)).toEqual([null, null, null, null])
  })

  it('reads litres and prices, comma or point', () => {
    expect(['38,52', '38.52', '1,789', '1.789', '40', '40,'].map(parseThousandths)).toEqual([
      38520, 38520, 1789, 1789, 40000, 40000,
    ])
    expect(['', '0', '1,2345', 'x', '-1'].map(parseThousandths)).toEqual([null, null, null, null, null])
  })

  it('goes from litres to price and back', () => {
    expect(unitPrice(5000, 27_500)).toBeCloseTo(1.818, 3)
    expect(quantityFor(5000, 1818)).toBe(27_503)
  })

  it('says consumption the Italian way', () => {
    expect(formatConsumption(5, 'petrol')).toBe('20,0 km/l')
    expect(formatConsumptionOther(5, 'petrol')).toBe('5,0 l/100 km')
    expect(formatConsumption(16.25, 'electricity')).toBe('16,3 kWh/100 km')
    expect(formatConsumption(4, 'methane')).toBe('25,0 km/kg')
  })
})

describe('categories and cars', () => {
  const named = (name: string, choice: Category['car'] = null) => ownCarRelation({ name, car: choice })

  it('understands the seeded categories', () => {
    const transport = SEED_CATEGORIES.find((c) => c.id === 'trasporti')
    expect(transport?.subcategories.map((s) => named(s.name))).toEqual(['fuel', 'car', 'car', null, 'car'])
    // Nothing else in the seed is about cars.
    for (const c of SEED_CATEGORIES.filter((s) => s.id !== 'trasporti')) {
      for (const item of [c, ...c.subcategories]) expect(named(item.name), item.name).toBeNull()
    }
  })

  it('understands other names, and what is not a car', () => {
    for (const name of ['Rifornimento carburante', 'Benzina', 'Metano', 'GPL', 'Ricarica auto'])
      expect(named(name)).toBe('fuel')
    for (const name of ['Auto', 'Bollo auto', 'Tagliando', 'Telepass', 'Assicurazione auto'])
      expect(named(name)).toBe('car')
    for (const name of ['Autobus', 'Noleggio auto', 'Autografi', 'Macchina del caffè', 'Bollo conto'])
      expect(named(name)).toBeNull()
  })

  it('lets the choice win, and the subcategory over the main one', () => {
    const c = (name: string, choice: Category['car'] = null) => ({ name, car: choice }) as Category
    expect(carRelationOf(c('Auto'), c('Varie'))).toBe('car')
    expect(carRelationOf(c('Auto'), c('Treni', 'none'))).toBe('none')
    expect(carRelationOf(c('Trasporti'), undefined)).toBe('none')
    expect(carRelationOf(c('Benzina', 'none'), undefined)).toBe('none')
  })
})

describe('car part of the expense sheet', () => {
  const draft = carDraftFrom(null)

  it("proposes the house's only car in use, for car expenses", () => {
    const old = car({ id: 'uno', endDate: '2025-01-01' })
    expect(defaultCarId('fuel', [car(), old])).toBe('panda')
    expect(defaultCarId('none', [car()])).toBeNull()
    expect(defaultCarId('car', [car(), car({ id: 'golf' })])).toBeNull()
    expect(defaultCarId('car', [old])).toBeNull()
  })

  it('works out the price from the litres, and the litres from the price', () => {
    const at = { relation: 'fuel' as const, car: car(), amountCents: 5000 }
    const byLitres = resolveCarDraft({ ...draft, km: '45.230', text: '27,5' }, at)
    expect(byLitres).toMatchObject({
      carId: 'panda',
      odometerKm: 45230,
      refuel: { energy: 'petrol', quantity: 27500, full: true },
      priceText: '1,818',
    })
    const byPrice = resolveCarDraft({ ...draft, typed: 'price', text: '1,818' }, at)
    expect(byPrice.refuel?.quantity).toBe(27503)
    expect(byPrice.quantityText).toBe('27,50')
  })

  it('stays optional, but refuses what it cannot read', () => {
    const at = { relation: 'fuel' as const, car: car(), amountCents: 5000 }
    expect(resolveCarDraft(draft, at)).toMatchObject({
      odometerKm: null,
      refuel: { quantity: null },
      kmInvalid: false,
      quantityInvalid: false,
    })
    expect(resolveCarDraft({ ...draft, km: 'boh', text: 'x' }, at)).toMatchObject({
      kmInvalid: true,
      quantityInvalid: true,
    })
  })

  it('keeps km and litres out of other expenses', () => {
    const typed = { ...draft, km: '45230', text: '30' }
    const other = resolveCarDraft(typed, { relation: 'car', car: car(), amountCents: 5000 })
    expect(other).toMatchObject({ carId: 'panda', odometerKm: null, refuel: null })
    expect(resolveCarDraft(typed, { relation: 'fuel', car: undefined, amountCents: 1 }).carId).toBeNull()
  })

  it('links the expense of a fuel shortcut to the only car', () => {
    const base = { icon: '', color: '', order: 0, isSystem: false, animationKey: null, budgetMonthlyCents: null }
    const more = { alertThresholds: [], special: null, outOfTotals: false, car: null }
    const categories = new Map<string, Category>([
      ['t', { id: 't', name: 'Trasporti', parentId: null, ...base, ...more }],
      ['b', { id: 'b', name: 'Benzina', parentId: 't', ...base, ...more }],
    ])
    const shortcut = {
      id: 's',
      title: 'Pieno',
      amountCents: 5000,
      categoryId: 't',
      subcategoryId: 'b',
      note: '',
      icon: null,
      order: 0,
      createdBy: 'anna',
    }
    expect(shortcutExpense(shortcut, categories, TODAY, [car()])).toMatchObject({
      carId: 'panda',
      refuel: { energy: 'petrol', quantity: null, full: true },
    })
  })
})

describe('backup', () => {
  it('brings back a car with its documents, and does not touch an identical one', () => {
    const at = '2026-12-01T10:00:00.000Z'
    const insurance = { path: 'households/casa/cars/panda/a.webp', width: 1, height: 1, sizeBytes: 1, uploadedAt: at }
    const { id, createdAt: _, ...rest } = car()
    const row = { ...rest, documents: { ...rest.documents, insurance }, createdAt: at, updatedAt: at, updatedBy: 'anna' }
    const file = parseBackup(JSON.stringify({ app: 'sossoldi', version: 1, exportedAt: at, cars: [{ id, ...row }] }))
    const empty = () => new Map<string, Record<string, unknown>>()
    const existing = {
      categories: empty(),
      events: empty(),
      recurring: empty(),
      shortcuts: empty(),
      balances: empty(),
      cars: empty(),
      importRules: empty(),
      expenses: empty(),
    }
    const plan = planRestore(file, existing, new Set(['anna']), 'anna')
    expect(plan.ops).toMatchObject([
      { kind: 'cars', id: 'panda', type: 'create', data: { documents: { insurance: { uploadedAt: at } } } },
    ])
    existing.cars.set(id, row)
    expect(planRestore(file, existing, new Set(['anna']), 'anna')).toMatchObject({ ops: [], unchanged: 1, invalid: 0 })
  })
})
