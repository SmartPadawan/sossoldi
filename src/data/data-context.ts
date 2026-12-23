import { createContext, useContext } from 'react'
import type { Ymd } from '../lib/dates'
import type { Car, Category, Expense, Member, Recurring, Shortcut, SpendingEvent, YearEndBalances } from './types'

/**
 * What changes rarely: categories, people, events, cars... Kept apart from the
 * expenses, which change all the time: a new one doesn't redraw the screens
 * that only need a category's name.
 */
export interface DataContextValue {
  today: Ymd
  /** False until categories are known (cache or server). */
  ready: boolean
  /** First run offline: categories can't be created yet. */
  needsNetwork: boolean
  categories: Category[]
  categoryById: Map<string, Category>
  /** Main categories, "Generali" last. */
  mainCategories: Category[]
  subcategoriesOf: (parentId: string) => Category[]
  /** Category ids whose expenses don't count in totals (Categorie › "Fuori dai totali"). */
  outOfTotals: ReadonlySet<string>
  members: Map<string, Member>
  me: Member | null
  /** Re-reads the member profiles (after editing one: they have no listener). */
  refreshMembers: () => void
  /** Start of the live expenses (see useLiveExpenses). */
  liveFrom: Ymd
  /** Every recurring expense, by title. */
  recurring: Recurring[]
  recurringLoaded: boolean
  /** Events, newest first. */
  events: SpendingEvent[]
  eventsLoaded: boolean
  eventById: Map<string, SpendingEvent>
  /** Shortcuts (ready-made expenses), in their order. */
  shortcuts: Shortcut[]
  shortcutsLoaded: boolean
  /** Balances at 31 December by year (Altro › Bilancio). */
  balancesByYear: ReadonlyMap<number, YearEndBalances>
  balancesLoaded: boolean
  /** Every car of the house, also the ones no longer used, by name. */
  cars: Car[]
  carsLoaded: boolean
}

export interface LiveExpensesValue {
  /** Live expenses with date >= liveFrom (every status). An unchanged expense stays the same object. */
  liveExpenses: Expense[]
  liveFrom: Ymd
  expensesLoaded: boolean
  /** Recurring occurrences waiting for confirmation (any date). */
  pendingExpenses: Expense[]
}

export const DataContext = createContext<DataContextValue | null>(null)

export function useData(): DataContextValue {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData must be used inside <DataProvider>')
  return value
}

export const LiveExpensesContext = createContext<LiveExpensesValue | null>(null)

/** The recent expenses: whoever calls it redraws at every change of any of them. */
export function useLiveExpenses(): LiveExpensesValue {
  const value = useContext(LiveExpensesContext)
  if (!value) throw new Error('useLiveExpenses must be used inside <DataProvider>')
  return value
}

/** Ids of the recent expenses far above the usual amount: a new set only when it really changes. */
export const UnusualContext = createContext<ReadonlySet<string>>(new Set())
