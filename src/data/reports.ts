import { doc, getDoc } from 'firebase/firestore'
import { z } from 'zod'
import { db } from '../firebase/app'
import { householdPath } from './refs'

/**
 * households/{id}/meta/reports: written only by Apps Script (see
 * apps-script/src/main.ts), read-only for the app.
 */

const timestampLike = z.custom<{ toDate: () => Date }>(
  (value) => typeof (value as { toDate?: unknown })?.toDate === 'function',
)

const reportSchema = z.object({
  label: z.string(),
  url: z.string(),
  generatedAt: timestampLike,
  expenses: z.number().optional(),
  receipts: z.number().optional(),
})

const metaSchema = z.object({
  folderUrl: z.string().optional(),
  scriptVersion: z.string().optional(),
  monthly: reportSchema.nullable().optional(),
  yearly: reportSchema.nullable().optional(),
  /** The installed script knows how to make backups. */
  canBackup: z.boolean().optional(),
  backup: z.object({ at: timestampLike, url: z.string(), expenses: z.number() }).nullable().optional(),
  recurring: z.object({ ranAt: timestampLike }).nullable().optional(),
  lastError: z
    .object({ job: z.enum(['daily', 'monthly', 'yearly', 'backup']), message: z.string(), at: timestampLike })
    .nullable()
    .optional(),
})

export interface ReportLink {
  label: string
  url: string
  generatedAt: Date
  expenses: number | null
  receipts: number | null
}

export interface ReportsStatus {
  folderUrl: string | null
  /** Version of the script that last ran (none before the first versions had one). */
  scriptVersion: string | null
  monthly: ReportLink | null
  yearly: ReportLink | null
  recurringAt: Date | null
  canBackup: boolean
  /** The last copy on Drive. */
  backup: { at: Date; url: string; expenses: number } | null
  lastError: { job: 'daily' | 'monthly' | 'yearly' | 'backup'; message: string; at: Date } | null
  fromCache: boolean
}

function link(r: z.infer<typeof reportSchema> | null | undefined): ReportLink | null {
  if (!r) return null
  return {
    label: r.label,
    url: r.url,
    generatedAt: r.generatedAt.toDate(),
    expenses: r.expenses ?? null,
    receipts: r.receipts ?? null,
  }
}

/** One read (no listener): the status changes at most once a day. null = no report yet. */
export async function loadReportsStatus(): Promise<ReportsStatus | null> {
  const snap = await getDoc(doc(db, householdPath(), 'meta', 'reports'))
  if (!snap.exists()) return null
  const parsed = metaSchema.safeParse(snap.data())
  if (!parsed.success) {
    console.warn('Ignoring malformed meta/reports', parsed.error)
    return null
  }
  const d = parsed.data
  return {
    folderUrl: d.folderUrl ?? null,
    scriptVersion: d.scriptVersion ?? null,
    monthly: link(d.monthly),
    yearly: link(d.yearly),
    canBackup: d.canBackup ?? false,
    backup: d.backup ? { ...d.backup, at: d.backup.at.toDate() } : null,
    recurringAt: d.recurring?.ranAt.toDate() ?? null,
    lastError: d.lastError ? { ...d.lastError, at: d.lastError.at.toDate() } : null,
    fromCache: snap.metadata.fromCache,
  }
}
