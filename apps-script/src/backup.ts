import {
  BACKUP_COLLECTIONS,
  backupFileName,
  backupsToDelete,
  driveBackupDue,
  type BackupCollection,
} from '../../src/backup/format'
import type { Firestore } from './firestore'
import { Timestamp, type Plain } from './values'

/**
 * The weekly copy on Drive (Altro › Backup e ripristino): the same file the
 * app downloads, so the app can restore it.
 */

/** As the app writes them: timestamps as ISO strings, to the millisecond. */
function toJson(value: Plain): unknown {
  if (value instanceof Timestamp) return new Date(value.iso).toISOString()
  if (Array.isArray(value)) return value.map(toJson)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, toJson(v)]))
}

export interface BackupContent {
  text: string
  expenses: number
}

export function backupContent(fs: Pick<Firestore, 'list'>, household: string, now: Date): BackupContent {
  const rows = {} as Record<BackupCollection, unknown[]>
  for (const name of BACKUP_COLLECTIONS) {
    rows[name] = fs.list(`${household}/${name}`).map((d) => ({ id: d.id, ...(toJson(d.data) as object) }))
  }
  // A house always has categories: without, something went wrong reading.
  if (rows.categories.length === 0) throw new Error('Backup vuoto: non ho letto nessuna categoria.')
  const backup = { app: 'sossoldi', version: 1, exportedAt: now.toISOString(), fromCache: false, ...rows }
  return { text: JSON.stringify(backup), expenses: rows.expenses.length }
}

/** Whether the house asked for the copies on Drive, and the last one is old enough. */
export function wantsBackup(fs: Pick<Firestore, 'get'>, household: string, today: string, force: boolean): boolean {
  if (fs.get(`${household}/settings/backup`)?.data.drive !== true) return false
  const last = fs.get(`${household}/meta/reports`)?.data.backup as { day?: Plain } | null | undefined
  return force || driveBackupDue(typeof last?.day === 'string' ? last.day : null, today)
}

/** Writes today's copy (replacing one already made today) and bins the ones too old. Returns its link. */
export function saveBackup(folder: GoogleAppsScript.Drive.Folder, today: string, content: BackupContent): string {
  const name = backupFileName(today)
  const files = new Map<string, GoogleAppsScript.Drive.File[]>()
  const found = folder.getFiles()
  while (found.hasNext()) {
    const file = found.next()
    if (!file.isTrashed()) files.set(file.getName(), [...(files.get(file.getName()) ?? []), file])
  }
  // First the new one, then the cleaning: a failure never leaves fewer copies than before.
  const created = folder.createFile(name, content.text, 'application/json')
  const old = [
    ...(files.get(name) ?? []),
    ...backupsToDelete([...files.keys(), name]).flatMap((n) => files.get(n) ?? []),
  ]
  for (const file of old) file.setTrashed(true)
  return created.getUrl()
}
