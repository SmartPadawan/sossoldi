/**
 * The yearly balance sheet ("Bilancio"), from the money on the accounts at
 * 31 December and the expenses of the year. Incomes are never imported:
 * what came in is estimated as what was put aside plus what went out.
 * Pure (no Firebase): Apps Script uses it for the yearly report too.
 */

/** One account's balance at 31 December, in cents (negative: a card still to be charged). */
export interface AccountBalance {
  name: string
  amountCents: number
  /** An investment (accumulation plan, time deposit…) at its value on 31 December; missing = cash. */
  investment?: boolean
}

/** The first year-end balances (31/12/2026): the starting point, the first balance sheet is the next year's. */
export const BALANCE_START_YEAR = 2026

/** A balance of 100 million euros: well beyond a household's accounts, still a safe integer. */
export const MAX_BALANCE_CENTS = 10_000_000_000

export const MAX_ACCOUNTS = 30

/** The accounts count as a single one: only their sum matters. */
export function balanceTotal(accounts: readonly AccountBalance[]): number {
  return accounts.reduce((sum, account) => sum + account.amountCents, 0)
}

/** The part of the total that is invested. */
export function investedTotal(accounts: readonly AccountBalance[]): number {
  return balanceTotal(accounts.filter((account) => account.investment))
}

export interface YearBilancio {
  year: number
  /** On the accounts at 31 December of the year before, and of the year. */
  startCents: number
  endCents: number
  /** Of which invested (at their value on 31 December): their changes are in `savedCents` too. */
  investedStartCents: number
  investedEndCents: number
  /** end − start: put aside (negative: taken from the savings). */
  savedCents: number
  /** Confirmed expenses of the year that count in the totals. */
  spentCents: number
  /** Confirmed expenses of categories "fuori dai totali": they left the accounts too. */
  outOfTotalsCents: number
  /** What came in, estimated: put aside + spent + out of the totals. */
  incomeCents: number
  /** Share of the income put aside (0.09 = 9%); null when the income is not positive. */
  savedShare: number | null
}

/**
 * The balance sheet of `year`, or null without the balances at 31 December
 * of both the year before (start) and the year (end).
 */
export function yearBilancio(
  year: number,
  start: readonly AccountBalance[] | null | undefined,
  end: readonly AccountBalance[] | null | undefined,
  spentCents: number,
  outOfTotalsCents: number,
): YearBilancio | null {
  if (!start || !end) return null
  const startCents = balanceTotal(start)
  const endCents = balanceTotal(end)
  const savedCents = endCents - startCents
  const incomeCents = savedCents + spentCents + outOfTotalsCents
  return {
    year,
    startCents,
    endCents,
    investedStartCents: investedTotal(start),
    investedEndCents: investedTotal(end),
    savedCents,
    spentCents,
    outOfTotalsCents,
    incomeCents,
    savedShare: incomeCents > 0 ? savedCents / incomeCents : null,
  }
}

/**
 * The year whose balances at 31 December are the next to write down: from
 * 31 December the year ending, before then the year just ended. Null before
 * the first one (BALANCE_START_YEAR).
 */
export function balancesYearDue(today: string): number | null {
  const year = Number(today.slice(0, 4))
  const target = today >= `${year}-12-31` ? year : year - 1
  return target >= BALANCE_START_YEAR ? target : null
}

/** Home reminder: from 31 December to the end of January, while that year's balances are missing. */
export function balancesReminderYear(today: string, hasBalances: (year: number) => boolean): number | null {
  const year = balancesYearDue(today)
  if (year === null || hasBalances(year)) return null
  return today >= `${year}-12-31` && today <= `${year + 1}-01-31` ? year : null
}
