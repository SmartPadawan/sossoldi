import { describe, expect, it } from 'vitest'
import type { Expense } from '../../src/data/types.ts'
import { defaultRecapYear, recapYears, yearRecap } from '../../src/insights/yearRecap.ts'

let n = 0
const e = (date: string, cents: number, extra: Partial<Expense> = {}) =>
  ({
    id: `e${n++}`,
    title: '',
    date,
    amountCents: cents,
    categoryId: 'casa',
    subcategoryId: null,
    status: 'confirmed',
    eventId: null,
    recurringId: null,
    createdAt: null,
    ...extra,
  }) as Expense

const NONE = new Set<string>()
/** The same amount on the 10th of every month. */
const everyMonth = (year: number, cents: number, extra: Partial<Expense> = {}) =>
  Array.from({ length: 12 }, (_, i) => e(`${year}-${String(i + 1).padStart(2, '0')}-10`, cents, extra))

describe('yearRecap', () => {
  it('totals a finished year, month by month, and compares it with the one before', () => {
    const recap = yearRecap(
      [...everyMonth(2025, 10_000), ...everyMonth(2026, 12_000), e('2026-08-15', 50_000), e('2027-01-02', 999)],
      2026,
      '2027-01-03',
      NONE,
    )!
    expect(recap).toMatchObject({
      ongoing: false,
      totalCents: 194_000,
      count: 13,
      startsIn: null,
      previous: { totalCents: 120_000, complete: true },
      monthlyAverageCents: Math.round(194_000 / 12),
      highest: { month: '2026-08-01', cents: 62_000 },
      lightest: { month: '2026-01-01', cents: 12_000 },
      topDay: { date: '2026-08-15', cents: 50_000 },
    })
    expect(recap.months).toHaveLength(12)
  })

  it('leaves out what waits for confirmation and what is out of totals', () => {
    const recap = yearRecap(
      [
        e('2026-03-01', 1000),
        e('2026-03-02', 5000, { status: 'pending' }),
        e('2026-03-03', 7000, { categoryId: 'polizza' }),
      ],
      2026,
      '2027-02-01',
      new Set(['polizza']),
    )!
    expect(recap.totalCents).toBe(1000)
    expect(recap.outOfTotalsCents).toBe(7000)
    expect(recap.startsIn).toBe('2026-03-01')
  })

  it('compares a running year with the same days of the year before', () => {
    const recap = yearRecap([...everyMonth(2025, 10_000), ...everyMonth(2026, 10_000)], 2026, '2026-03-20', NONE)!
    expect(recap).toMatchObject({
      ongoing: true,
      totalCents: 30_000,
      previous: { totalCents: 30_000, complete: true },
      // March isn't over.
      monthlyAverageCents: 10_000,
    })
    expect(recap.months.filter((m) => !m.open)).toHaveLength(2)
  })

  it('does not compare with a year that has holes', () => {
    const recap = yearRecap(
      [...everyMonth(2025, 10_000).slice(4), ...everyMonth(2026, 10_000)],
      2026,
      '2027-01-03',
      NONE,
    )!
    expect(recap.previous).toEqual({ totalCents: 80_000, complete: false })
    expect(recap.categories[0].previousCents).toBeNull()
    expect(recap.risen).toBeNull()
  })

  it('does not take today’s missing month of the year before for a hole', () => {
    const recap = yearRecap([...everyMonth(2025, 10_000), ...everyMonth(2026, 10_000)], 2026, '2026-03-05', NONE)!
    expect(recap.previous).toEqual({ totalCents: 20_000, complete: true })
  })

  it('says which categories went up and down the most, even the ones gone', () => {
    const recap = yearRecap(
      [
        ...everyMonth(2025, 10_000),
        e('2025-05-01', 40_000, { categoryId: 'viaggi' }),
        ...everyMonth(2026, 11_000),
        e('2026-05-01', 500, { categoryId: 'salute' }),
      ],
      2026,
      '2027-01-03',
      NONE,
    )!
    expect(recap.risen).toEqual({ categoryId: 'casa', cents: 12_000 })
    expect(recap.fallen).toEqual({ categoryId: 'viaggi', cents: -40_000 })
    expect(recap.categories.map((c) => [c.categoryId, c.previousCents])).toEqual([
      ['casa', 120_000],
      ['salute', 0],
    ])
  })

  it('counts deleted categories as the one that stands for them', () => {
    const recap = yearRecap(
      [e('2026-01-01', 100, { categoryId: 'x' }), e('2026-01-02', 200)],
      2026,
      '2027-01-03',
      NONE,
      () => 'generali',
    )!
    expect(recap.categories).toMatchObject([{ categoryId: 'generali', cents: 300, share: 1 }])
  })

  it('finds the biggest expenses, the events and the title that comes back', () => {
    const recap = yearRecap(
      [
        e('2026-01-01', 100, { title: 'Bar' }),
        e('2026-02-01', 100, { title: 'bar ' }),
        e('2026-03-01', 100, { title: 'Bar' }),
        ...everyMonth(2026, 5000, { title: 'Affitto', recurringId: 'r' }),
        e('2026-07-01', 9000, { eventId: 'mare' }),
        e('2026-07-02', 1000, { eventId: 'mare' }),
        e('2026-09-02', 20_000, { eventId: 'festa' }),
      ],
      2026,
      '2027-01-03',
      NONE,
    )!
    expect(recap.topTitle).toEqual({ title: 'Bar', count: 3 })
    expect(recap.events).toEqual([
      { eventId: 'festa', cents: 20_000, count: 1 },
      { eventId: 'mare', cents: 10_000, count: 2 },
    ])
    expect(recap.topExpenses.map((x) => x.amountCents)).toEqual([20_000, 9000, 5000, 5000, 5000])
  })

  it('has nothing to say about an empty year', () => {
    expect(yearRecap([e('2025-01-01', 100)], 2026, '2026-06-01', NONE)).toBeNull()
  })
})

describe('recapYears', () => {
  it('lists the years with expenses, newest first, and opens the one just ended in January', () => {
    const years = recapYears(
      [e('2024-05-01', 1), e('2026-05-01', 1), e('2027-01-02', 1), e('2027-12-01', 1)],
      NONE,
      '2027-01-03',
    )
    expect(years).toEqual([2027, 2026, 2024])
    expect(defaultRecapYear(years, '2027-01-03')).toBe(2026)
    expect(defaultRecapYear(years, '2027-02-01')).toBe(2027)
    expect(defaultRecapYear([2024], '2027-02-01')).toBe(2024)
    expect(defaultRecapYear([], '2027-02-01')).toBeNull()
  })
})
