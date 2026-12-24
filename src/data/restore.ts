import { getDocsFromServer, serverTimestamp, Timestamp, writeBatch, type DocumentReference } from 'firebase/firestore'
import { db } from '../firebase/app'
import { historyIsStale } from '../history/store'
import { toJson } from './json'
import {
  carRef,
  carsCol,
  categoriesCol,
  categoryRef,
  eventRef,
  eventsCol,
  expenseRef,
  expensesCol,
  membersCol,
  importRuleRef,
  importRulesCol,
  recurringCol,
  recurringRef,
  shortcutRef,
  shortcutsCol,
  balancesCol,
  balancesRef,
} from './refs'
import { mapPhotos, planRestore, RESTORE_ORDER, type BackupFile, type RestoreKind, type RestorePlan } from './restorePlan'

/** Firestore allows 500 writes per batch. */
const BATCH_SIZE = 400

const collections = {
  categories: categoriesCol,
  events: eventsCol,
  recurring: recurringCol,
  shortcuts: shortcutsCol,
  balances: balancesCol,
  cars: carsCol,
  importRules: importRulesCol,
  expenses: expensesCol,
}

const refs: Record<RestoreKind, (id: string) => DocumentReference> = {
  categories: categoryRef,
  events: eventRef,
  recurring: recurringRef,
  shortcuts: shortcutRef,
  balances: (id: string) => balancesRef(Number(id)),
  cars: carRef,
  importRules: importRuleRef,
  expenses: expenseRef,
}

export interface RestoreResult {
  created: number
  updated: number
  unchanged: number
  invalid: number
}

/** Photo dates travel as ISO strings: back to Firestore timestamps. */
function toFirestore(data: Record<string, unknown>): Record<string, unknown> {
  return mapPhotos(data, (at) => (typeof at === 'string' ? Timestamp.fromDate(new Date(at)) : at))
}

/**
 * Brings the database back to the backup's content (see restorePlan.ts).
 * Needs the network: it compares with the server, not with this phone's cache.
 */
export async function restoreBackup(file: BackupFile, uid: string): Promise<RestoreResult> {
  const [members, ...snaps] = await Promise.all([
    getDocsFromServer(membersCol()),
    ...RESTORE_ORDER.map((kind) => getDocsFromServer(collections[kind]())),
  ])
  const existing = Object.fromEntries(
    RESTORE_ORDER.map((kind, i) => [
      kind,
      new Map(snaps[i].docs.map((d) => [d.id, toJson(d.data()) as Record<string, unknown>])),
    ]),
  ) as Record<RestoreKind, Map<string, Record<string, unknown>>>
  const plan: RestorePlan = planRestore(file, existing, new Set(members.docs.map((d) => d.id)), uid)

  for (let i = 0; i < plan.ops.length; i += BATCH_SIZE) {
    const batch = writeBatch(db)
    for (const op of plan.ops.slice(i, i + BATCH_SIZE)) {
      const data = toFirestore(op.data)
      const ref = refs[op.kind](op.id)
      if (op.type === 'create') {
        // Import rules have no creation date.
        const created = op.kind === 'importRules' ? {} : { createdAt: serverTimestamp() }
        batch.set(ref, { ...data, ...created, updatedAt: serverTimestamp(), updatedBy: uid })
      } else {
        batch.update(ref, { ...data, updatedAt: serverTimestamp(), updatedBy: uid })
      }
    }
    await batch.commit()
  }
  historyIsStale()

  return {
    created: plan.ops.filter((op) => op.type === 'create').length,
    updated: plan.ops.filter((op) => op.type === 'update').length,
    unchanged: plan.unchanged,
    invalid: plan.invalid,
  }
}
