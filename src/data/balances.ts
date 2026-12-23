import { deleteDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import type { AccountBalance } from '../balance/bilancio'
import { balancesRef } from './refs'
import { balancesInputSchema, type YearEndBalances } from './types'

/**
 * Balances at 31 December (Altro › Bilancio), one document per year, id =
 * the year. Like every write here, these don't wait for the server.
 */

export function saveBalances(
  year: number,
  accounts: AccountBalance[],
  existing: YearEndBalances | undefined,
  uid: string,
): Promise<void> {
  const data = { accounts: balancesInputSchema.parse(accounts) }
  if (existing) return updateDoc(balancesRef(year), { ...data, updatedBy: uid, updatedAt: serverTimestamp() })
  return setDoc(balancesRef(year), {
    year,
    ...data,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
}

export function deleteBalances(year: number): Promise<void> {
  return deleteDoc(balancesRef(year))
}
