import type { User } from 'firebase/auth'
import {
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore'
import { memberIndex } from '../config/allowlist'
import { db } from '../firebase/app'
import { categoriesCol, categoryRef, householdRef, memberRef } from './refs'
import { buildSeedDocs } from './seed'

const AVATAR_COLORS = ['cerulean', 'peach'] as const

function defaultDisplayName(user: User): string {
  const first = user.displayName?.trim().split(/\s+/)[0]
  const name = first || user.email?.split('@')[0] || 'Io'
  return name.slice(0, 30)
}

/**
 * First-run setup, run when online: household document, own member profile
 * and the initial categories. Every step checks the server first, so a
 * second phone (or a second run) changes nothing.
 */
export async function bootstrapHousehold(user: User): Promise<void> {
  const household = await getDocFromServer(householdRef())
  if (!household.exists()) {
    await setDoc(householdRef(), { name: 'Casa', currency: 'EUR', createdAt: serverTimestamp() }).catch(
      // The other phone may have created it a moment earlier: fine.
      (error: unknown) => console.warn('Household already created?', error),
    )
  }

  const me = await getDocFromServer(memberRef(user.uid))
  if (!me.exists()) {
    await setDoc(memberRef(user.uid), {
      email: user.email,
      displayName: defaultDisplayName(user),
      avatarColor: AVATAR_COLORS[memberIndex(user.email) % AVATAR_COLORS.length],
      easterEggFound: false,
      createdAt: serverTimestamp(),
    })
  }

  const anyCategory = await getDocsFromServer(query(categoriesCol(), limit(1)))
  if (anyCategory.empty) {
    // Deterministic ids: a concurrent seed from the other phone writes the
    // same documents. 42 writes fit in one batch (limit 500).
    const batch = writeBatch(db)
    for (const { id, data } of buildSeedDocs(user.uid, serverTimestamp())) {
      batch.set(categoryRef(id), data)
    }
    await batch.commit()
  }
}
