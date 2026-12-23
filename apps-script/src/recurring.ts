import { occurrenceId, occurrencesBetween } from '../../src/recurring/schedule'
import { household } from './config'
import { FirestoreError, type Firestore, type Write } from './firestore'
import { toRecurring, type Recurring } from './model'
import { encodeFields } from './values'

/**
 * Creates the due occurrences of recurring expenses, exactly like the app
 * (src/recurring/generate.ts): same schedule code, same deterministic ids
 * rec_{id}_{YYYYMMDD}, one transaction per recurring expense, occurrences
 * already there are never touched. Fixed amounts are created confirmed,
 * variable ones pending.
 */

const CHUNK = 100
const ATTEMPTS = 3

export interface GenerationResult {
  confirmed: number
  pending: number
}

function occurrenceWrite(fs: Firestore, rec: Recurring, dueDate: string, createdBy: string): Write {
  return {
    update: {
      name: fs.name(`${household()}/expenses/${occurrenceId(rec.id, dueDate)}`),
      fields: encodeFields({
        title: rec.title,
        amountCents: rec.amountCents,
        date: dueDate,
        categoryId: rec.categoryId,
        subcategoryId: rec.subcategoryId,
        note: rec.note,
        carId: rec.carId,
        receipt: null,
        receiptPending: false,
        status: rec.amountType === 'fixed' ? 'confirmed' : 'pending',
        recurringId: rec.id,
        dueDate,
        postponedTo: null,
        createdBy,
        updatedBy: createdBy,
      }),
    },
    currentDocument: { exists: false },
    updateTransforms: [
      { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
      { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
    ],
  }
}

/** One transaction: up to CHUNK missing occurrences. */
function round(fs: Firestore, recurringId: string, today: string, createdBy: string) {
  const transaction = fs.beginTransaction()
  try {
    const recPath = `${household()}/recurring/${recurringId}`
    const [recDoc] = fs.batchGet([recPath], transaction)
    const rec = recDoc ? toRecurring(recDoc) : null
    const dates = rec && rec.active ? occurrencesBetween(rec, rec.generatedThrough, today) : []
    if (!rec || dates.length === 0) {
      fs.rollback(transaction)
      return { done: true, created: [] as Recurring['amountType'][] }
    }
    const chunk = dates.slice(0, CHUNK)
    const paths = chunk.map((date) => `${household()}/expenses/${occurrenceId(rec.id, date)}`)
    const existing = fs.batchGet(paths, transaction)
    const writes: Write[] = []
    chunk.forEach((date, i) => {
      if (!existing[i]) writes.push(occurrenceWrite(fs, rec, date, createdBy))
    })
    const done = chunk.length === dates.length
    writes.push({
      update: {
        name: fs.name(recPath),
        fields: encodeFields({ generatedThrough: done ? today : chunk[chunk.length - 1] }),
      },
      updateMask: { fieldPaths: ['generatedThrough'] },
      currentDocument: { exists: true },
    })
    fs.commit(writes, transaction)
    return { done, created: writes.slice(0, -1).map(() => rec.amountType) }
  } catch (error) {
    try {
      fs.rollback(transaction)
    } catch {
      // Already closed by the failed commit.
    }
    throw error
  }
}

function withRetry<T>(run: () => T): T {
  for (let attempt = 1; ; attempt++) {
    try {
      return run()
    } catch (error) {
      // 409 ABORTED: contention with a phone doing the same; run again.
      const retriable = error instanceof FirestoreError && error.status === 409
      if (!retriable || attempt >= ATTEMPTS) throw error
    }
  }
}

export function generateOccurrences(fs: Firestore, today: string, createdBy: string): GenerationResult {
  const result: GenerationResult = { confirmed: 0, pending: 0 }
  const recurring = fs
    .list(`${household()}/recurring`)
    .map(toRecurring)
    .filter((r): r is Recurring => r !== null && r.active)
  for (const rec of recurring) {
    if (occurrencesBetween(rec, rec.generatedThrough, today).length === 0) continue
    for (;;) {
      const { done, created } = withRetry(() => round(fs, rec.id, today, createdBy))
      for (const type of created) result[type === 'fixed' ? 'confirmed' : 'pending'] += 1
      if (done) break
    }
  }
  return result
}
