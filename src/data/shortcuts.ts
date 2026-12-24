import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase/app'
import { track } from '../outbox/track'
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
  const data = shortcutInputSchema.parse(input)
  const write = setDoc(shortcutRef(id), {
    ...data,
    order,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  return track({ kind: 'shortcut', action: 'create', id, name: data.title }, write)
}

export function updateShortcut(existing: Shortcut, input: ShortcutInput, uid: string): Promise<void> {
  const data = shortcutInputSchema.parse(input)
  const write = updateDoc(shortcutRef(existing.id), { ...data, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'shortcut', action: 'update', id: existing.id, name: data.title, fields: data }, write)
}

export function deleteShortcut(id: string): Promise<void> {
  return track({ kind: 'shortcut', action: 'delete', id }, deleteDoc(shortcutRef(id)))
}

/** "Annulla" after a delete: the same shortcut again, same id and place. */
export function restoreShortcut(shortcut: Shortcut, uid: string): Promise<void> {
  const { id, order, createdBy, ...input } = shortcut
  const write = setDoc(shortcutRef(id), {
    ...input,
    order,
    createdBy,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  return track({ kind: 'shortcut', action: 'create', id, name: shortcut.title }, write)
}

/** Saves the new order (only the shortcuts that moved). */
export function reorderShortcuts(ordered: Shortcut[], uid: string): Promise<void> | null {
  const batch = writeBatch(db)
  let moved: { id: string; order: number } | null = null
  ordered.forEach((shortcut, index) => {
    if (shortcut.order === index) return
    batch.update(shortcutRef(shortcut.id), { order: index, updatedBy: uid, updatedAt: serverTimestamp() })
    moved ??= { id: shortcut.id, order: index }
  })
  // A cast: assigned inside the callback, where TypeScript doesn't look.
  const first = moved as { id: string; order: number } | null
  return first && track({ kind: 'shortcut', action: 'order', id: first.id, fields: { order: first.order } }, batch.commit())
}
