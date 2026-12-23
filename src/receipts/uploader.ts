import { FirebaseError } from 'firebase/app'
import { serverTimestamp, updateDoc } from 'firebase/firestore'
import { deleteObject, ref, uploadBytes } from 'firebase/storage'
import { auth, storage } from '../firebase/app'
import { carRef, expenseRef } from '../data/refs'
import { isUnsettled } from '../outbox/store'
import {
  carPhotoPath,
  enqueueDelete,
  getUploadJob,
  listJobs,
  receiptPath,
  removeJob,
  type DeleteJob,
  type UploadJob,
} from './queue'
import { forgetReceiptUrl } from './urls'

const PERMANENT = new Set(['storage/unauthorized', 'permission-denied', 'storage/invalid-argument'])

function code(error: unknown): string {
  return error instanceof FirebaseError ? error.code : ''
}

async function deleteQuietly(path: string): Promise<void> {
  try {
    await deleteObject(ref(storage, path))
  } catch (error) {
    if (code(error) !== 'storage/object-not-found') throw error
  }
}

async function processUpload(job: UploadJob, uid: string): Promise<void> {
  const path = job.car ? carPhotoPath(job.car.id, job.fileName) : receiptPath(job.expenseId, job.fileName)
  try {
    await uploadBytes(ref(storage, path), job.blob, { contentType: job.contentType })
  } catch (error) {
    if (!PERMANENT.has(code(error))) throw error
    // Rejected by the rules (should not happen after compression): give up
    // on this photo so the expense doesn't stay "pending" forever.
    console.warn('Receipt upload rejected', error)
    await removeJob(job)
    if (job.car) return
    await updateDoc(expenseRef(job.expenseId), {
      receiptPending: false,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined)
    return
  }

  // Replaced by a newer photo, or removed, while uploading: drop this one.
  const current = await getUploadJob(job.expenseId)
  if (!current || current.queuedAt !== job.queuedAt) {
    await deleteQuietly(path)
    return
  }

  try {
    const photo = {
      path,
      width: job.width,
      height: job.height,
      sizeBytes: job.blob.size,
      uploadedAt: serverTimestamp(),
    }
    const stamps = { updatedBy: uid, updatedAt: serverTimestamp() }
    if (job.car) await updateDoc(carRef(job.car.id), { [`documents.${job.car.document}`]: photo, ...stamps })
    else await updateDoc(expenseRef(job.expenseId), { receipt: photo, receiptPending: false, ...stamps })
  } catch (error) {
    if (!job.car && isUnsettled(job.expenseId)) {
      // The server refused the expense itself: keep the photo for when it is saved again.
      await deleteQuietly(path)
      return
    }
    if (code(error) !== 'not-found') throw error
    // The expense (or car) was deleted (maybe on the other phone): no orphan files.
    await deleteQuietly(path)
    await removeJob(job)
    return
  }

  await removeJob(job)
  if (job.replacePath && job.replacePath !== path) await enqueueDelete(job.replacePath)
}

async function processDelete(job: DeleteJob): Promise<void> {
  await deleteQuietly(job.path)
  forgetReceiptUrl(job.path)
  await removeJob(job)
}

const MAX_PASSES = 5

async function drain(): Promise<void> {
  // Jobs can be added while draining (e.g. the old photo to delete after a
  // replacement): read the queue again until it's empty.
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    const jobs = await listJobs()
    if (jobs.length === 0) return
    for (const job of jobs) {
      if (job.kind === 'upload' && !job.car && isUnsettled(job.expenseId)) continue
      const uid = auth.currentUser?.uid
      if (!navigator.onLine || !uid) return
      try {
        if (job.kind === 'upload') await processUpload(job, uid)
        else await processDelete(job)
      } catch (error) {
        // Network trouble: stop here, the next "online" event retries.
        console.warn('Receipt queue paused', error)
        return
      }
    }
  }
}

let running: Promise<void> | null = null

/** Uploads/deletes queued receipts. One run at a time, across tabs too. */
export function processReceiptQueue(): Promise<void> {
  if (running) return running
  const locks = navigator.locks
  running = (
    locks
      ? locks.request('sossoldi-receipt-queue', { ifAvailable: true }, async (lock) => {
          if (lock) await drain()
        })
      : drain()
  ).finally(() => {
    running = null
  })
  return running
}
