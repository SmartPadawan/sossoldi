import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase/app'
import { shortcutRef, shortcutsCol } from './refs'
import { shortcutInputSchema, type Shortcut, type ShortcutInput } from './types'

/**
 * Shortcuts: ready-made expenses, shared by the household, in a chosen order.
 * Like every write here, these don't wait for the server (see expenses.ts).
 */

export function newShortcutId(): string {
  return doc(shortcutsCol()).id
}

/** A new shortcut goes at the end of the list. */
export function createShortcut(id: string, input: ShortcutInput, order: number, uid: string): Promise<void> {
  return setDoc(shortcutRef(id), {
    ...shortcutInputSchema.parse(input),
    order,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
}

export function updateShortcut(existing: Shortcut, input: ShortcutInput, uid: string): Promise<void> {
  return updateDoc(shortcutRef(existing.id), {
    ...shortcutInputSchema.parse(input),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
}

export function deleteShortcut(id: string): Promise<void> {
  return deleteDoc(shortcutRef(id))
}

/** "Annulla" after a delete: the same shortcut again, same id and place. */
export function restoreShortcut(shortcut: Shortcut, uid: string): Promise<void> {
  const { id, order, createdBy, ...input } = shortcut
  return setDoc(shortcutRef(id), {
    ...input,
    order,
    createdBy,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
}

/** Saves the new order (only the shortcuts that moved). */
export function reorderShortcuts(ordered: Shortcut[], uid: string): Promise<void> | null {
  const batch = writeBatch(db)
  let changes = 0
  ordered.forEach((shortcut, index) => {
    if (shortcut.order === index) return
    batch.update(shortcutRef(shortcut.id), { order: index, updatedBy: uid, updatedAt: serverTimestamp() })
    changes += 1
  })
  return changes ? batch.commit() : null
}
