import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore'
import { follow } from '../outbox/store'
import { track } from '../outbox/track'
import type { CompressedPhoto } from '../receipts/compress'
import { cancelUpload, enqueueDelete, enqueueUpload, newFileName } from '../receipts/queue'
import { emitExpenseEvent } from './events'
import { expenseRef, expensesCol } from './refs'
import { expenseInputSchema, type Expense, type ExpenseInput } from './types'

/**
 * Writes never wait for the server: Firestore applies them to the local cache
 * right away (so the UI updates, also offline) and syncs them later. The
 * returned promise settles when the server answers; callers only use it to
 * report a rejection. The outbox follows creations and edits, to tell about a
 * refusal also after the app was closed. Receipt photos go through the
 * IndexedDB upload queue.
 */

/** 'queued': its photo is already waiting in the upload queue (saving again after a refusal). */
export type ReceiptChange =
  | { type: 'keep' }
  | { type: 'set'; photo: CompressedPhoto }
  | { type: 'remove' }
  | { type: 'queued' }

function logQueueError(error: unknown) {
  console.warn('Receipt queue error', error)
}

function queuePhoto(expenseId: string, photo: CompressedPhoto, replacePath: string | null) {
  enqueueUpload({
    expenseId,
    blob: photo.blob,
    contentType: photo.contentType,
    fileName: newFileName(photo.extension),
    width: photo.width,
    height: photo.height,
    replacePath,
  }).catch(logQueueError)
}

export function newExpenseId(): string {
  return doc(expensesCol()).id
}

export function createExpense(id: string, input: ExpenseInput, uid: string, receipt: ReceiptChange): Promise<void> {
  const data = expenseInputSchema.parse(input)
  const withPhoto = receipt.type === 'set' || receipt.type === 'queued'
  const write = setDoc(expenseRef(id), {
    ...data,
    receipt: null,
    receiptPending: withPhoto,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  if (receipt.type === 'set') queuePhoto(id, receipt.photo, null)
  const expense: Expense = {
    id,
    ...data,
    receipt: null,
    receiptPending: withPhoto,
    hasReceipt: withPhoto,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    importRef: null,
    createdBy: uid,
    createdAt: new Date(),
    updatedBy: uid,
    updatedAt: new Date(),
    pendingSync: true,
  }
  emitExpenseEvent({ type: 'saved', expense })
  follow(expense, null, write)
  return write
}

/** "Annulla" right after a shortcut saved an expense (no photo involved). */
export function undoNewExpense(id: string): Promise<void> {
  const write = deleteDoc(expenseRef(id))
  emitExpenseEvent({ type: 'deleted', id })
  return write
}

export function updateExpense(
  existing: Expense,
  input: ExpenseInput,
  uid: string,
  receipt: ReceiptChange,
  /** Confirming a recurring occurrence ("Da confermare"). */
  options: { confirm?: boolean } = {},
): Promise<void> {
  const data = expenseInputSchema.parse(input)
  const statusFields = options.confirm ? { status: 'confirmed' as const, postponedTo: null } : {}
  const receiptFields =
    receipt.type === 'set' || receipt.type === 'queued'
      ? // The old photo stays visible until the new one is uploaded.
        { receiptPending: true }
      : receipt.type === 'remove'
        ? { receipt: null, receiptPending: false }
        : {}
  const write = updateDoc(expenseRef(existing.id), {
    ...data,
    ...receiptFields,
    ...statusFields,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  if (receipt.type === 'set') queuePhoto(existing.id, receipt.photo, existing.receipt?.path ?? null)
  if (receipt.type === 'remove') {
    cancelUpload(existing.id).catch(logQueueError)
    if (existing.receipt) enqueueDelete(existing.receipt.path).catch(logQueueError)
  }
  const next: Expense = {
    ...existing,
    ...data,
    ...statusFields,
    updatedBy: uid,
    updatedAt: new Date(),
    pendingSync: true,
  }
  if (receipt.type === 'set' || receipt.type === 'queued') next.receiptPending = true
  if (receipt.type === 'remove') {
    next.receipt = null
    next.receiptPending = false
  }
  next.hasReceipt = next.receipt !== null || next.receiptPending
  emitExpenseEvent({ type: 'saved', expense: next })
  follow(next, existing, write)
  return write
}

export function deleteExpense(existing: Expense): Promise<void> {
  const write = deleteDoc(expenseRef(existing.id))
  cancelUpload(existing.id).catch(logQueueError)
  if (existing.receipt) enqueueDelete(existing.receipt.path).catch(logQueueError)
  emitExpenseEvent({ type: 'deleted', id: existing.id })
  return track({ kind: 'expense', action: 'delete', id: existing.id, name: existing.title }, write)
}

/** "Rimanda": the occurrence comes back on that date, labelled "rimandata". */
export function postponeOccurrence(existing: Expense, date: string, uid: string): Promise<void> {
  const write = updateDoc(expenseRef(existing.id), {
    postponedTo: date,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  emitExpenseEvent({
    type: 'saved',
    expense: { ...existing, postponedTo: date, updatedBy: uid, updatedAt: new Date(), pendingSync: true },
  })
  return track({ kind: 'expense', action: 'update', id: existing.id, name: existing.title, fields: { postponedTo: date } }, write)
}

/** "Annulla" after "Salta": the occurrence is waiting again in "Da confermare". */
export function restoreOccurrence(existing: Expense, uid: string): Promise<void> {
  const write = updateDoc(expenseRef(existing.id), {
    status: 'pending',
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  emitExpenseEvent({
    type: 'saved',
    expense: { ...existing, status: 'pending', updatedBy: uid, updatedAt: new Date(), pendingSync: true },
  })
  return track({ kind: 'expense', action: 'update', id: existing.id, name: existing.title, fields: { status: 'pending' } }, write)
}

/** "Salta": this occurrence won't come (never counted anywhere). */
export function skipOccurrence(existing: Expense, uid: string): Promise<void> {
  const write = updateDoc(expenseRef(existing.id), {
    status: 'skipped',
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  emitExpenseEvent({
    type: 'saved',
    expense: { ...existing, status: 'skipped', updatedBy: uid, updatedAt: new Date(), pendingSync: true },
  })
  return track({ kind: 'expense', action: 'update', id: existing.id, name: existing.title, fields: { status: 'skipped' } }, write)
}
