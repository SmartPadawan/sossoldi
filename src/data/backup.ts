import { collection, getDocs, type QuerySnapshot } from 'firebase/firestore'
import { BACKUP_COLLECTIONS, type BackupCollection } from '../backup/format'
import { db } from '../firebase/app'
import { toJson } from './json'
import { householdPath } from './refs'

/**
 * "Scarica il file": every document of the household, as plain JSON
 * (timestamps as ISO strings), to keep as a safety net. One read per document.
 */

export type Backup = {
  app: 'sossoldi'
  version: 1
  exportedAt: string
  /** true when read from this phone's cache (offline): it may be incomplete. */
  fromCache: boolean
} & Record<BackupCollection, Record<string, unknown>[]>

function rows(snap: QuerySnapshot): Record<string, unknown>[] {
  return snap.docs
    .map((d) => ({ id: d.id, ...(toJson(d.data()) as Record<string, unknown>) }))
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
}

export async function buildBackup(now: Date = new Date()): Promise<Backup> {
  const snaps = await Promise.all(BACKUP_COLLECTIONS.map((name) => getDocs(collection(db, householdPath(), name))))
  const content = Object.fromEntries(BACKUP_COLLECTIONS.map((name, i) => [name, rows(snaps[i])])) as Record<
    BackupCollection,
    Record<string, unknown>[]
  >
  return {
    app: 'sossoldi',
    version: 1,
    exportedAt: now.toISOString(),
    fromCache: snaps.some((s) => s.metadata.fromCache),
    ...content,
  }
}

/** Saves the backup as a .json file (Downloads on Android). */
export function downloadBackup(backup: Backup, fileName: string): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
