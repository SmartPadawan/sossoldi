import { createStore, del, entries, get, set } from 'idb-keyval'
import { householdPath } from '../data/refs'
import type { CarDocument } from '../data/types'

/**
 * Offline queue for receipt photos and car documents (IndexedDB, this phone only).
 * - upload jobs: one per expense (or car document); a newer photo replaces the older job.
 * - delete jobs: files to remove from Storage (replaced or removed photos,
 *   deleted expenses).
 * The uploader (./uploader) drains it whenever the phone is online.
 */

export interface UploadJob {
  kind: 'upload'
  /** The expense it belongs to; for a car document, its job id (carPhotoJob). */
  expenseId: string
  /** Set for the photo of a car document. */
  car?: { id: string; document: CarDocument }
  blob: Blob
  contentType: string
  fileName: string
  width: number
  height: number
  /** Photo being replaced, deleted once the new one is attached. */
  replacePath: string | null
  queuedAt: number
}

export interface DeleteJob {
  kind: 'delete'
  path: string
  queuedAt: number
}

export type ReceiptJob = UploadJob | DeleteJob

/**
 * On disk the photo is plain bytes: Safari can't always store a Blob (never in a private window).
 * `blob` is how it was stored before: photos already waiting on a phone keep it.
 */
type StoredUpload = Omit<UploadJob, 'blob'> & { bytes?: ArrayBuffer; blob?: Blob }
type StoredJob = StoredUpload | DeleteJob

function fromStore({ bytes, blob, ...job }: StoredUpload): UploadJob {
  return { ...job, blob: blob ?? new Blob([bytes ?? new ArrayBuffer(0)], { type: job.contentType }) }
}

const store = createStore('sossoldi-receipts', 'jobs')
const uploadKey = (expenseId: string) => `upload:${expenseId}`
const deleteKey = (path: string) => `delete:${path}`

const EVENT = 'sossoldi:receipt-queue'

function changed() {
  window.dispatchEvent(new Event(EVENT))
}

export function onQueueChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}

export async function enqueueUpload({ blob, ...job }: Omit<UploadJob, 'kind' | 'queuedAt'>): Promise<void> {
  const stored: StoredUpload = { ...job, bytes: await blob.arrayBuffer(), kind: 'upload', queuedAt: Date.now() }
  await set(uploadKey(job.expenseId), stored, store)
  changed()
}

export async function enqueueDelete(path: string): Promise<void> {
  await set(deleteKey(path), { kind: 'delete', path, queuedAt: Date.now() } satisfies DeleteJob, store)
  changed()
}

export async function getUploadJob(expenseId: string): Promise<UploadJob | undefined> {
  const job = await get<StoredUpload>(uploadKey(expenseId), store)
  return job && fromStore(job)
}

/** Drops a pending photo (e.g. the user removed it, or deleted the expense). */
export async function cancelUpload(expenseId: string): Promise<void> {
  await del(uploadKey(expenseId), store)
  changed()
}

export async function removeJob(job: ReceiptJob): Promise<void> {
  await del(job.kind === 'upload' ? uploadKey(job.expenseId) : deleteKey(job.path), store)
  changed()
}

/** Oldest first. */
export async function listJobs(): Promise<ReceiptJob[]> {
  const all = await entries<string, StoredJob>(store)
  return all.map(([, job]) => (job.kind === 'upload' ? fromStore(job) : job)).sort((a, b) => a.queuedAt - b.queuedAt)
}

/** Job id of a car document's photo, in place of an expense id. */
export function carPhotoJob(carId: string, document: CarDocument): string {
  return `car:${carId}:${document}`
}

export function carPhotoPath(carId: string, fileName: string): string {
  return `${householdPath()}/cars/${carId}/${fileName}`
}

export function receiptPath(expenseId: string, fileName: string): string {
  return `${householdPath()}/receipts/${expenseId}/${fileName}`
}

export function newFileName(extension: string): string {
  const random = Math.random().toString(36).slice(2, 8)
  return `${Date.now().toString(36)}-${random}.${extension}`
}
