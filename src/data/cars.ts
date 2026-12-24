import {
  doc,
  getDocsFromServer,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase/app'
import type { CompressedPhoto } from '../receipts/compress'
import { cancelUpload, carPhotoJob, enqueueDelete, enqueueUpload, newFileName } from '../receipts/queue'
import { chunkOperations } from './categoryHelpers'
import { track } from '../outbox/track'
import { toExpense } from './convert'
import { emitExpenseEvent } from './events'
import { carRef, carsCol, expenseRef, expensesCol, recurringCol, recurringRef } from './refs'
import {
  CAR_DOCUMENTS,
  carDeadlinesSchema,
  carInputSchema,
  type Car,
  type CarDeadlines, type CarDocument, type CarInput, type Expense } from './types'

/**
 * Cars of the house (Altro › Auto). Like every write here, these don't wait
 * for the server (see expenses.ts); only deleting a car needs the network.
 */

export type CarPhotoChanges = Partial<Record<CarDocument, { type: 'set'; photo: CompressedPhoto } | { type: 'remove' }>>

function logQueueError(error: unknown) {
  console.warn('Receipt queue error', error)
}

export function newCarId(): string {
  return doc(carsCol()).id
}

/** Photos go through the receipts' offline upload queue, one job per document. */
function queuePhotos(carId: string, existing: Car | null, changes: CarPhotoChanges): void {
  for (const slot of CAR_DOCUMENTS) {
    const change = changes[slot]
    if (!change) continue
    const jobId = carPhotoJob(carId, slot)
    const old = existing?.documents[slot]?.path ?? null
    if (change.type === 'set') {
      const { photo } = change
      enqueueUpload({
        expenseId: jobId,
        car: { id: carId, document: slot },
        blob: photo.blob,
        contentType: photo.contentType,
        fileName: newFileName(photo.extension),
        width: photo.width,
        height: photo.height,
        replacePath: old,
      }).catch(logQueueError)
    } else {
      cancelUpload(jobId).catch(logQueueError)
      if (old) enqueueDelete(old).catch(logQueueError)
    }
  }
}

export function createCar(id: string, input: CarInput, photos: CarPhotoChanges, uid: string): Promise<void> {
  const data = carInputSchema.parse(input)
  const write = setDoc(carRef(id), {
    ...data,
    endDate: null,
    endKm: null,
    documents: { registrationFront: null, registrationBack: null, insurance: null },
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  queuePhotos(id, null, photos)
  return track({ kind: 'car', action: 'create', id, name: data.name }, write)
}

export function updateCar(existing: Car, input: CarInput, photos: CarPhotoChanges, uid: string): Promise<void> {
  const removed = Object.fromEntries(
    CAR_DOCUMENTS.filter((slot) => photos[slot]?.type === 'remove').map((slot) => [`documents.${slot}`, null]),
  )
  const data = carInputSchema.parse(input)
  const write = updateDoc(carRef(existing.id), {
    ...data,
    ...removed,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  })
  queuePhotos(existing.id, existing, photos)
  return track({ kind: 'car', action: 'update', id: existing.id, name: data.name, fields: data }, write)
}

/** The whole map each time: cars added before deadlines existed don't have it. */
export function setCarDeadlines(id: string, deadlines: CarDeadlines, uid: string): Promise<void> {
  const fields = { deadlines: carDeadlinesSchema.parse(deadlines) }
  const write = updateDoc(carRef(id), { ...fields, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'car', action: 'update', id, fields }, write)
}

/** "Concludi utilizzo": the car leaves the pickers; its expenses and numbers stay. */
export function concludeCar(id: string, end: { date: string; km: number | null }, uid: string): Promise<void> {
  const fields = { endDate: end.date, endKm: end.km }
  const write = updateDoc(carRef(id), { ...fields, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'car', action: 'update', id, fields }, write)
}

export function reopenCar(id: string, uid: string): Promise<void> {
  const fields = { endDate: null, endKm: null }
  const write = updateDoc(carRef(id), { ...fields, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'car', action: 'update', id, fields }, write)
}

/** Deletes the car and its document photos; expenses and recurring stay, without a car. Needs the network. */
export async function deleteCar(car: Car, uid: string): Promise<void> {
  const [expenseSnap, recurringSnap] = await Promise.all([
    getDocsFromServer(query(expensesCol(), where('carId', '==', car.id))),
    getDocsFromServer(query(recurringCol(), where('carId', '==', car.id))),
  ])
  const refs = [...expenseSnap.docs.map((d) => expenseRef(d.id)), ...recurringSnap.docs.map((d) => recurringRef(d.id))]
  for (const chunk of chunkOperations(refs)) {
    const batch = writeBatch(db)
    for (const ref of chunk) batch.update(ref, { carId: null, updatedBy: uid, updatedAt: serverTimestamp() })
    await batch.commit()
  }
  const batch = writeBatch(db)
  batch.delete(carRef(car.id))
  await batch.commit()

  for (const slot of CAR_DOCUMENTS) {
    cancelUpload(carPhotoJob(car.id, slot)).catch(logQueueError)
    const photo = car.documents[slot]
    if (photo) enqueueDelete(photo.path).catch(logQueueError)
  }
  for (const expense of expenseSnap.docs.map(toExpense).filter((e): e is Expense => e !== null)) {
    emitExpenseEvent({ type: 'saved', expense: { ...expense, carId: null } })
  }
}
