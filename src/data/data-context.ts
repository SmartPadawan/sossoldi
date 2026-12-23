import { createContext, useContext } from 'react'
import type { Ymd } from '../lib/dates'
import type { Car, Category, Expense, Member, Recurring, Shortcut, SpendingEvent, YearEndBalances } from './types'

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
  /** Live expenses with date >= liveFrom (every status). */
  liveExpenses: Expense[]
  liveFrom: Ymd
  expensesLoaded: boolean
  /** Every recurring expense, by title. */
  recurring: Recurring[]
  recurringLoaded: boolean
  /** Recurring occurrences waiting for confirmation (any date). */
  pendingExpenses: Expense[]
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

export const DataContext = createContext<DataContextValue | null>(null)

export function useData(): DataContextValue {
  const value = useContext(DataContext)
  if (!value) throw new Error('useData must be used inside <DataProvider>')
  return value
}
