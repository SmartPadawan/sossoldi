import { collection, doc } from 'firebase/firestore'
import { db } from '../firebase/app'

let currentHousehold: string | null = null

/**
 * The signed-in account's house (see config/allowlist): set by AuthProvider
 * before any screen reads data. Every path below lives under it.
 */
export function setHousehold(id: string): void {
  currentHousehold = id
}

export function householdId(): string {
  if (!currentHousehold) throw new Error('No household: nobody is signed in')
  return currentHousehold
}

export function householdPath(): string {
  return `households/${householdId()}`
}

export const householdRef = () => doc(db, householdPath())
export const membersCol = () => collection(db, householdPath(), 'members')
export const memberRef = (uid: string) => doc(db, householdPath(), 'members', uid)
export const categoriesCol = () => collection(db, householdPath(), 'categories')
export const categoryRef = (id: string) => doc(db, householdPath(), 'categories', id)
export const expensesCol = () => collection(db, householdPath(), 'expenses')
export const expenseRef = (id: string) => doc(db, householdPath(), 'expenses', id)
export const recurringCol = () => collection(db, householdPath(), 'recurring')
export const recurringRef = (id: string) => doc(db, householdPath(), 'recurring', id)
export const eventsCol = () => collection(db, householdPath(), 'events')
export const eventRef = (id: string) => doc(db, householdPath(), 'events', id)
export const carsCol = () => collection(db, householdPath(), 'cars')
export const carRef = (id: string) => doc(db, householdPath(), 'cars', id)
export const importRulesCol = () => collection(db, householdPath(), 'importRules')
export const importRuleRef = (id: string) => doc(db, householdPath(), 'importRules', id)
export const importBatchesCol = () => collection(db, householdPath(), 'importBatches')
export const importBatchRef = (id: string) => doc(db, householdPath(), 'importBatches', id)
export const balancesCol = () => collection(db, householdPath(), 'balances')
export const balancesRef = (year: number) => doc(db, householdPath(), 'balances', String(year))
export const shortcutsCol = () => collection(db, householdPath(), 'shortcuts')
export const shortcutRef = (id: string) => doc(db, householdPath(), 'shortcuts', id)
