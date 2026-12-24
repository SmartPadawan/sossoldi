import { doc, onSnapshot, serverTimestamp, setDoc, type FieldValue } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { householdPath } from '../data/refs'
import { db } from '../firebase/app'
import { track } from '../outbox/track'

/**
 * How the house wants its backups (households/{id}/settings/backup), chosen in
 * Altro › Backup e ripristino. One for the house: if one downloads the file,
 * the other isn't reminded. The report script reads `drive`.
 */
export interface BackupSettings {
  /** A copy on Drive every week, made by the report script. */
  drive: boolean
  /** Reminder of the file to download, every so many days; null = none. */
  reminderDays: number | null
  /** When the reminder was turned on: the first one comes that many days later. */
  reminderSince: Date | null
  /** Last complete file downloaded, by anyone in the house. */
  lastManualAt: Date | null
}

export const NO_BACKUP: BackupSettings = { drive: false, reminderDays: null, reminderSince: null, lastManualAt: null }

export const MAX_REMINDER_DAYS = 365

const date = z.custom<{ toDate: () => Date }>((v) => typeof (v as { toDate?: unknown } | null)?.toDate === 'function')

const settingsSchema = z.object({
  drive: z.boolean(),
  reminderDays: z.number().int().min(1).max(MAX_REMINDER_DAYS).nullable(),
  reminderSince: date.nullable(),
  lastManualAt: date.nullable(),
})

const settingsRef = () => doc(db, householdPath(), 'settings', 'backup')

/** Null while loading. */
export function useBackupSettings(): BackupSettings | null {
  const [settings, setSettings] = useState<BackupSettings | null>(null)
  useEffect(
    () =>
      onSnapshot(
        settingsRef(),
        // Without, "it doesn't exist" stays "not in the cache": the server's answer only changes the metadata.
        { includeMetadataChanges: true },
        (snap) => {
          // Nothing on this phone yet and no answer from the server: not known.
          if (!snap.exists()) {
            if (!snap.metadata.fromCache) setSettings(NO_BACKUP)
            return
          }
          const parsed = settingsSchema.safeParse(snap.data({ serverTimestamps: 'estimate' }))
          if (!parsed.success) console.warn('Ignoring malformed settings/backup', parsed.error)
          const d = parsed.data
          setSettings(
            d
              ? {
                  drive: d.drive,
                  reminderDays: d.reminderDays,
                  reminderSince: d.reminderSince?.toDate() ?? null,
                  lastManualAt: d.lastManualAt?.toDate() ?? null,
                }
              : NO_BACKUP,
          )
        },
        (error) => console.warn('Backup settings listener failed', error),
      ),
    [],
  )
  return settings
}

type Change = Partial<Record<keyof BackupSettings, boolean | number | null | FieldValue>>

/** Writes only what changes; the first time, the rest too (the rules want every field). */
function write(current: BackupSettings, change: Change, uid: string): Promise<void> {
  const everything = { ...current, ...change }
  const first = current === NO_BACKUP
  const write = setDoc(
    settingsRef(),
    { ...(first ? everything : change), updatedBy: uid, updatedAt: serverTimestamp() },
    { merge: true },
  )
  // The dates are the server's: what can be compared later is the choice.
  const { drive, reminderDays } = everything
  return track({ kind: 'backup', action: 'update', id: 'backup', fields: { drive, reminderDays } }, write)
}

export function setDriveBackup(current: BackupSettings, on: boolean, uid: string): Promise<void> {
  return write(current, { drive: on }, uid)
}

export function setBackupReminder(current: BackupSettings, days: number | null, uid: string): Promise<void> {
  const start = days !== null && current.reminderDays === null
  return write(
    current,
    {
      reminderDays: days,
      ...(start ? { reminderSince: serverTimestamp() } : {}),
      ...(days === null ? { reminderSince: null } : {}),
    },
    uid,
  )
}

export function noteManualBackup(current: BackupSettings, uid: string): Promise<void> {
  return write(current, { lastManualAt: serverTimestamp() }, uid)
}
