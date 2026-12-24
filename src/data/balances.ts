import { deleteDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import type { AccountBalance } from '../balance/bilancio'
import { track } from '../outbox/track'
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
  const id = String(year)
  if (existing) {
    const write = updateDoc(balancesRef(year), { ...data, updatedBy: uid, updatedAt: serverTimestamp() })
    return track({ kind: 'balances', action: 'update', id, name: id, fields: data }, write)
  }
  const write = setDoc(balancesRef(year), {
    year,
    ...data,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  return track({ kind: 'balances', action: 'create', id, name: id }, write)
}

export function deleteBalances(year: number): Promise<void> {
  return track({ kind: 'balances', action: 'delete', id: String(year), name: String(year) }, deleteDoc(balancesRef(year)))
}
