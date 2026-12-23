import { describe, expect, it } from 'vitest'
import {
  balancesReminderYear,
  balancesYearDue,
  balanceTotal,
  BALANCE_START_YEAR,
  investedTotal,
  yearBilancio,
} from '../../src/balance/bilancio'

const start = [
  { name: 'Conto', amountCents: 1_200_000 },
  { name: 'Altro conto', amountCents: 300_000 },
]
const end = [
  { name: 'Conto', amountCents: 1_500_000 },
  { name: 'Altro conto', amountCents: 335_050 },
  { name: 'Carta di credito', amountCents: -35_050 },
]

describe('bilancio', () => {
  it('adds the accounts up as a single one (a card still to be charged is negative)', () => {
    expect(balanceTotal(start)).toBe(1_500_000)
    expect(balanceTotal(end)).toBe(1_800_000)
    expect(balanceTotal([])).toBe(0)
  })

  it('estimates the income as put aside + spent + out of the totals', () => {
    expect(yearBilancio(2027, start, end, 3_000_000, 120_000)).toEqual({
      year: 2027,
      startCents: 1_500_000,
      endCents: 1_800_000,
      investedStartCents: 0,
      investedEndCents: 0,
      savedCents: 300_000,
      spentCents: 3_000_000,
      outOfTotalsCents: 120_000,
      incomeCents: 3_420_000,
      savedShare: 300_000 / 3_420_000,
    })
  })

  it('shows money taken from the savings, and no share without a positive income', () => {
    const lower = yearBilancio(2027, end, start, 2_000_000, 0)
    expect(lower?.savedCents).toBe(-300_000)
    expect(lower?.incomeCents).toBe(1_700_000)
    expect(yearBilancio(2027, end, start, 100_000, 0)?.savedShare).toBeNull()
  })

  it('counts investments in the total and in what was put aside, and tells how much is invested', () => {
    const plan = (amountCents: number) => ({ name: 'Piano di accumulo', amountCents, investment: true })
    expect(investedTotal([...start, plan(400_000)])).toBe(400_000)
    const b = yearBilancio(2027, [...start, plan(400_000)], [...end, plan(650_000)], 3_000_000, 0)
    expect(b).toMatchObject({
      startCents: 1_900_000,
      endCents: 2_450_000,
      investedStartCents: 400_000,
      investedEndCents: 650_000,
      savedCents: 550_000,
      incomeCents: 3_550_000,
    })
  })

  it('needs both year ends', () => {
    expect(yearBilancio(2027, null, end, 1, 0)).toBeNull()
    expect(yearBilancio(2027, start, undefined, 1, 0)).toBeNull()
  })

  it('asks for the year ending from 31 December, for the year just ended before', () => {
    expect(BALANCE_START_YEAR).toBe(2026)
    expect(balancesYearDue('2026-10-02')).toBeNull()
    expect(balancesYearDue('2026-12-30')).toBeNull()
    expect(balancesYearDue('2026-12-31')).toBe(2026)
    expect(balancesYearDue('2027-01-05')).toBe(2026)
    expect(balancesYearDue('2027-12-30')).toBe(2026)
    expect(balancesYearDue('2027-12-31')).toBe(2027)
  })

  it('reminds in Home from 31 December to the end of January, until the balances are in', () => {
    const none = () => false
    expect(balancesReminderYear('2026-12-30', none)).toBeNull()
    expect(balancesReminderYear('2026-12-31', none)).toBe(2026)
    expect(balancesReminderYear('2027-01-31', none)).toBe(2026)
    expect(balancesReminderYear('2027-02-01', none)).toBeNull()
    expect(balancesReminderYear('2027-01-10', (year) => year === 2026)).toBeNull()
  })
})
