import type { Ymd } from '../lib/dates'

/**
 * What a backup is, the same for the file downloaded from the app
 * (data/backup.ts) and for the copies the report script leaves on Drive
 * (apps-script/src/backup.ts): "Ripristina" reads both. No date library here:
 * it would end up in the script to paste.
 */

/** Collections of a house that end up in the file. */
export const BACKUP_COLLECTIONS = [
  'categories',
  'expenses',
  'recurring',
  'members',
  'events',
  // These came later: older backups don't have them.
  'shortcuts',
  'balances',
  'cars',
  'importRules',
] as const

export type BackupCollection = (typeof BACKUP_COLLECTIONS)[number]

const PREFIX = 'sossoldi-backup-'
const SUFFIX = '.json'

export function backupFileName(day: Ymd): string {
  return `${PREFIX}${day}${SUFFIX}`
}

function dayOf(name: string): Ymd | null {
  if (!name.startsWith(PREFIX) || !name.endsWith(SUFFIX)) return null
  const day = name.slice(PREFIX.length, -SUFFIX.length)
  return /^\d{4}-\d\d-\d\d$/.test(day) ? day : null
}

/** Drive: a new copy when the last one is this old. */
export const DRIVE_EVERY_DAYS = 7
/** Past this, something is wrong with the script (a run or two may be skipped). */
export const DRIVE_LATE_DAYS = 10
const KEEP_LATEST = 8
const KEEP_MONTHS = 12

/**
 * The copies on Drive no longer needed: kept are the latest eight and, for
 * mistakes noticed late, the last one of each of the latest twelve months.
 * Names that aren't ours are never returned.
 */
export function backupsToDelete(names: readonly string[]): string[] {
  const ours = names
    .map((name) => ({ name, day: dayOf(name) }))
    .filter((f): f is { name: string; day: Ymd } => f.day !== null)
    .sort((a, b) => (a.day < b.day ? 1 : -1))
  const keep = new Set(ours.slice(0, KEEP_LATEST).map((f) => f.name))
  const months = new Set<string>()
  for (const { name, day } of ours) {
    const month = day.slice(0, 7)
    if (months.has(month)) continue
    if (months.size === KEEP_MONTHS) break
    months.add(month)
    keep.add(name)
  }
  return ours.filter((f) => !keep.has(f.name)).map((f) => f.name)
}

/** Whether Drive needs a new copy today. */
export function driveBackupDue(last: Ymd | null, today: Ymd): boolean {
  return last === null || (Date.parse(today) - Date.parse(last)) / 86_400_000 >= DRIVE_EVERY_DAYS
}
