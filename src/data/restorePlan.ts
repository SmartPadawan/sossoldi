import { z } from 'zod'
import {
  balancesDocSchema,
  carDocSchema,
  categoryDocSchema,
  eventDocSchema,
  expenseDocSchema,
  recurringDocSchema,
  shortcutDocSchema,
} from './types'

/**
 * "Ripristina dal backup": what to write to go back to the file's content.
 * Pure (no Firestore) so it can be tested; restore.ts reads and writes.
 *
 * - A document missing from the database is created again (its author stays,
 *   the creation date becomes today's: the rules pin it to the server time).
 * - A document that differs from the file is brought back to the file.
 * - Documents added after the backup are left alone: nothing gets deleted.
 * Members (profiles) are not restored: each person edits only their own.
 */

export type RestoreKind = 'categories' | 'events' | 'recurring' | 'shortcuts' | 'balances' | 'cars' | 'importRules' | 'expenses'

/** Categories first: expenses and recurring point at them. */
export const RESTORE_ORDER: readonly RestoreKind[] = [
  'categories',
  'events',
  'recurring',
  'shortcuts',
  'balances',
  'cars',
  'importRules',
  'expenses',
]

type Row = Record<string, unknown>

export interface RestoreOp {
  kind: RestoreKind
  id: string
  type: 'create' | 'update'
  /**
   * Content fields as JSON (receipt.uploadedAt as an ISO string). No audit
   * stamps: the writer adds them. createdBy only on create.
   */
  data: Row
}

export interface RestorePlan {
  ops: RestoreOp[]
  unchanged: number
  /** Rows of the file that don't look like So'ssoldi documents. */
  invalid: number
}

export interface BackupFile {
  exportedAt: string
  categories: Row[]
  events: Row[]
  recurring: Row[]
  /** Empty for backups made before shortcuts, balances, cars and import rules were in the file. */
  shortcuts: Row[]
  balances: Row[]
  cars: Row[]
  importRules: Row[]
  expenses: Row[]
}

export class NotABackupError extends Error {}

/** Checks that the text is a So'ssoldi backup (downloaded from the app, or a copy from Drive). */
export function parseBackup(text: string): BackupFile {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new NotABackupError('not JSON')
  }
  const v = value as Record<string, unknown> | null
  if (!v || v.app !== 'sossoldi' || v.version !== 1) throw new NotABackupError('not a So’ssoldi backup')
  const rows = (key: string): Row[] =>
    Array.isArray(v[key]) ? (v[key] as unknown[]).filter((r): r is Row => typeof r === 'object' && r !== null) : []
  return {
    exportedAt: typeof v.exportedAt === 'string' ? v.exportedAt : '',
    categories: rows('categories'),
    events: rows('events'),
    recurring: rows('recurring'),
    shortcuts: rows('shortcuts'),
    balances: rows('balances'),
    cars: rows('cars'),
    importRules: rows('importRules'),
    expenses: rows('expenses'),
  }
}

// ---- Content of a document, from the file or from the database --------------

const importRuleSchema = z.object({
  key: z.string().min(1).max(100),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable(),
  title: z.string().min(1).max(40),
})

const STAMPS = ['createdAt', 'updatedAt', 'updatedBy'] as const

/** Applies `date` to when each photo of the row (receipt, car documents) was uploaded. */
export function mapPhotos(row: Row, date: (uploadedAt: unknown) => unknown): Row {
  const photo = (p: unknown) =>
    p && typeof p === 'object' ? { ...p, uploadedAt: date((p as Row).uploadedAt) } : p
  const out: Row = { ...row }
  if ('receipt' in out) out.receipt = photo(out.receipt)
  if (out.documents && typeof out.documents === 'object')
    out.documents = Object.fromEntries(Object.entries(out.documents).map(([key, p]) => [key, photo(p)]))
  return out
}

/** ISO strings → objects with toDate(), so the app's schemas accept them. */
function reviveDates(row: Row): Row {
  const date = (v: unknown) => (typeof v === 'string' ? { toDate: () => new Date(v) } : v)
  const out: Row = { ...row }
  for (const key of ['createdAt', 'updatedAt']) if (key in out) out[key] = date(out[key])
  return mapPhotos(out, date)
}

function isoOf(value: unknown): string | null {
  if (typeof value === 'string') return value
  const toDate = (value as { toDate?: () => Date } | null)?.toDate
  return typeof toDate === 'function' ? toDate.call(value).toISOString() : null
}

/** Removes undefined (Firestore refuses it) and the audit stamps. */
function withoutStamps(row: Row): Row {
  const out: Row = {}
  for (const [key, value] of Object.entries(row)) {
    if (value !== undefined && !(STAMPS as readonly string[]).includes(key)) out[key] = value
  }
  return out
}

/**
 * The fields that make a document what it is, with defaults for the optional
 * ones, or null when the row isn't valid. Input rows are JSON (timestamps as
 * ISO strings), as in the backup file.
 */
export function contentOf(kind: RestoreKind, json: Row): Row | null {
  const row = reviveDates(json)
  switch (kind) {
    case 'categories': {
      const p = categoryDocSchema.safeParse(row)
      if (!p.success) return null
      return {
        ...p.data,
        budgetMonthlyCents: p.data.budgetMonthlyCents ?? null,
        alertThresholds: p.data.alertThresholds ?? null,
        special: p.data.special ?? null,
        outOfTotals: p.data.outOfTotals ?? false,
        car: p.data.car ?? null,
      }
    }
    case 'events': {
      const p = eventDocSchema.safeParse(row)
      if (!p.success) return null
      return withoutStamps({ ...p.data, closed: p.data.closed ?? false, archived: p.data.archived ?? false })
    }
    case 'recurring': {
      const p = recurringDocSchema.safeParse(row)
      if (!p.success) return null
      const { months, ...frequency } = p.data.frequency
      return withoutStamps({
        ...p.data,
        carId: p.data.carId ?? null,
        frequency: months ? { ...frequency, months } : frequency,
      })
    }
    case 'shortcuts': {
      const p = shortcutDocSchema.safeParse(row)
      return p.success ? withoutStamps({ ...p.data, icon: p.data.icon ?? null }) : null
    }
    case 'balances': {
      const p = balancesDocSchema.safeParse(row)
      // The id is the year.
      if (!p.success || String(p.data.year) !== json.id) return null
      return withoutStamps(p.data)
    }
    case 'cars': {
      const p = carDocSchema.safeParse(row)
      return p.success ? mapPhotos(withoutStamps({ ...p.data, deadlines: p.data.deadlines ?? null }), isoOf) : null
    }
    case 'importRules': {
      const p = importRuleSchema.safeParse(row)
      return p.success ? p.data : null
    }
    case 'expenses': {
      const p = expenseDocSchema.safeParse(row)
      if (!p.success) return null
      return withoutStamps({
        ...mapPhotos(p.data, isoOf),
        eventId: p.data.eventId ?? null,
        deductible: p.data.deductible ?? null,
        warrantyUntil: p.data.warrantyUntil ?? null,
        importRef: p.data.importRef ?? null,
        carId: p.data.carId ?? null,
        odometerKm: p.data.odometerKm ?? null,
        refuel: p.data.refuel ?? null,
        carDeadline: p.data.carDeadline ?? null,
      })
    }
  }
}

/** Fields that don't count as a difference, and are never overwritten. */
const KEEP_ON_UPDATE = ['createdBy', 'receiptPending']

function comparable(content: Row): string {
  const sorted = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(sorted)
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.keys(value as Row)
          .sort()
          .map((k) => [k, sorted((value as Row)[k])]),
      )
    }
    return value
  }
  const rest = { ...content }
  for (const key of KEEP_ON_UPDATE) delete rest[key]
  return JSON.stringify(sorted(rest))
}

/**
 * @param existing  per kind, the documents now in the database (id → JSON data)
 * @param members   uids of the household: a restored document keeps its author only if still one of them
 * @param me        who restores (author of documents whose author is unknown)
 */
export function planRestore(
  file: BackupFile,
  existing: Record<RestoreKind, Map<string, Row>>,
  members: ReadonlySet<string>,
  me: string,
): RestorePlan {
  const plan: RestorePlan = { ops: [], unchanged: 0, invalid: 0 }
  for (const kind of RESTORE_ORDER) {
    for (const json of file[kind]) {
      const id = typeof json.id === 'string' && json.id !== '' && !json.id.includes('/') ? json.id : null
      const content = id ? contentOf(kind, json) : null
      if (!id || !content) {
        plan.invalid += 1
        continue
      }
      const current = existing[kind].get(id)
      const currentContent = current ? contentOf(kind, current) : null
      if (!current) {
        const data = { ...content }
        if ('createdBy' in data && !members.has(String(data.createdBy))) data.createdBy = me
        // A photo in some phone's upload queue of that time will never arrive.
        if (kind === 'expenses') data.receiptPending = false
        plan.ops.push({ kind, id, type: 'create', data })
      } else if (currentContent && comparable(currentContent) === comparable(content)) {
        plan.unchanged += 1
      } else {
        const data = { ...content }
        for (const key of KEEP_ON_UPDATE) delete data[key]
        plan.ops.push({ kind, id, type: 'update', data })
      }
    }
  }
  return plan
}
