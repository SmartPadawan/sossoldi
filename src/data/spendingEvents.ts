import { doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../firebase/app'
import { track } from '../outbox/track'
import { toExpense } from './convert'
import { emitExpenseEvent } from './events'
import { eventRef, eventsCol, expenseRef, expensesCol } from './refs'
import type { Expense } from './types'

/**
 * Events: named groups of expenses across categories ("Vacanza Puglia 2026").
 * Like every write here, these don't wait for the server (see expenses.ts).
 */

export function eventName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').slice(0, 40)
}

/** Creates the event and returns its id right away (works offline). */
export function createEvent(name: string, uid: string): { id: string; write: Promise<void> } {
  const ref = doc(eventsCol())
  const write = setDoc(ref, {
    name: eventName(name),
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  return { id: ref.id, write: track({ kind: 'event', action: 'create', id: ref.id, name: eventName(name) }, write) }
}

export function renameEvent(id: string, name: string, uid: string): Promise<void> {
  const fields = { name: eventName(name) }
  const write = updateDoc(eventRef(id), { ...fields, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'event', action: 'update', id, name: fields.name, fields }, write)
}

/** A closed event keeps its expenses and total, but leaves the pickers and the "+" fan. */
export function setEventClosed(id: string, closed: boolean, uid: string): Promise<void> {
  // Reopening also takes it out of the archive.
  const fields = closed ? { closed } : { closed, archived: false }
  const write = updateDoc(eventRef(id), { ...fields, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'event', action: 'update', id, fields }, write)
}

/**
 * An archived event leaves the events list for "Archivio" (and is closed);
 * taken out of the archive it goes back to the list, still closed.
 */
export function setEventArchived(id: string, archived: boolean, uid: string): Promise<void> {
  const fields = archived ? { archived, closed: true } : { archived }
  const write = updateDoc(eventRef(id), { ...fields, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'event', action: 'update', id, fields }, write)
}

/** Moves one expense into an event (or out of it, with null). */
export function setExpenseEvent(expense: Expense, eventId: string | null, uid: string): Promise<void> {
  const write = updateDoc(expenseRef(expense.id), { eventId, updatedBy: uid, updatedAt: serverTimestamp() })
  emitExpenseEvent({
    type: 'saved',
    expense: { ...expense, eventId, updatedBy: uid, updatedAt: new Date(), pendingSync: true },
  })
  return track({ kind: 'expense', action: 'update', id: expense.id, name: expense.title, fields: { eventId } }, write)
}

/** Every expense of the event, of any date (one-shot read). */
export async function eventExpenses(eventId: string): Promise<Expense[]> {
  const snap = await getDocs(query(expensesCol(), where('eventId', '==', eventId)))
  return snap.docs.map(toExpense).filter((e): e is Expense => e !== null)
}

/** Deletes the event; its expenses stay, just without an event. Needs the network. */
export async function deleteEvent(eventId: string, uid: string): Promise<void> {
  const expenses = await eventExpenses(eventId)
  // 500 writes per batch: one event never gets near that, but stay safe.
  for (let i = 0; i < expenses.length; i += 400) {
    const batch = writeBatch(db)
    for (const expense of expenses.slice(i, i + 400)) {
      batch.update(expenseRef(expense.id), { eventId: null, updatedBy: uid, updatedAt: serverTimestamp() })
    }
    await batch.commit()
  }
  const batch = writeBatch(db)
  batch.delete(eventRef(eventId))
  await batch.commit()
  for (const expense of expenses) emitExpenseEvent({ type: 'saved', expense: { ...expense, eventId: null } })
}
