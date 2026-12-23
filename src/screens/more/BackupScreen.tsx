import { ClockCounterClockwiseIcon, DownloadSimpleIcon } from '@phosphor-icons/react'
import { useRef, useState } from 'react'
import { useCurrentUser } from '../../auth/auth-context'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useToast } from '../../components/toast-context'
import { copy, fill } from '../../copy/it'
import { buildBackup, downloadBackup } from '../../data/backup'
import { useData } from '../../data/data-context'
import { NotABackupError, parseBackup, type BackupFile } from '../../data/restorePlan'
import { photosEnabled } from '../../firebase/config'
import { formatDayMonthInstant } from '../../lib/dates'
import styles from '../MoreScreen.module.css'
import { SettingsPage } from './SettingsPage'

function BackupCard() {
  const user = useCurrentUser()
  const { today } = useData()
  const { showToast } = useToast()
  const [running, setRunning] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [toRestore, setToRestore] = useState<BackupFile | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  async function chooseFile(file: File | undefined) {
    if (!file) return
    try {
      setToRestore(parseBackup(await file.text()))
    } catch (error) {
      console.warn('Not a backup', error)
      showToast(error instanceof NotABackupError ? copy.more.restoreNotBackup : copy.more.restoreFailed, 'error')
    }
  }

  async function restore(file: BackupFile) {
    setToRestore(null)
    if (!navigator.onLine) {
      showToast(copy.more.restoreOffline, 'error')
      return
    }
    setRestoring(true)
    try {
      // Loaded only when needed: nobody restores every day.
      const { restoreBackup } = await import('../../data/restore')
      const result = await restoreBackup(file, user.uid)
      showToast(
        result.created + result.updated === 0
          ? copy.more.restoreNothing
          : fill(copy.more.restoreDone, {
              nuovi: result.created,
              aggiornati: result.updated,
              uguali: result.unchanged,
            }),
        'success',
      )
      if (result.invalid > 0) showToast(fill(copy.more.restoreInvalid, { n: result.invalid }), 'warning')
    } catch (error) {
      console.warn('Restore failed', error)
      showToast(copy.more.restoreFailed, 'error')
    } finally {
      setRestoring(false)
    }
  }

  async function exportAll() {
    setRunning(true)
    try {
      const backup = await buildBackup()
      const file = fill(copy.more.backupFileName, { data: today })
      downloadBackup(backup, file)
      showToast(fill(copy.more.backupDone, { n: backup.expenses.length, file }), 'success')
      if (backup.fromCache) showToast(copy.more.backupOffline, 'warning')
    } catch (error) {
      console.warn('Backup failed', error)
      showToast(copy.more.backupFailed, 'error')
    } finally {
      setRunning(false)
    }
  }

  return (
    <>
      <section className={styles.card} aria-labelledby="backup-export">
        <h2 id="backup-export" className={styles.heading}>
          {copy.more.backupExport}
        </h2>
        <p className={styles.muted}>{copy.more.backupHint}</p>
        <Button variant="soft" block onClick={() => void exportAll()} disabled={running} aria-busy={running}>
          <DownloadSimpleIcon size={22} aria-hidden="true" />
          {running ? copy.more.backupRunning : copy.more.backupButton}
        </Button>
      </section>
      <section className={styles.card} aria-labelledby="backup-restore">
        <h2 id="backup-restore" className={styles.heading}>
          {copy.more.restore}
        </h2>
        <p className={styles.muted}>{copy.more.restoreHint}</p>
        <Button
          variant="soft"
          block
          onClick={() => fileInput.current?.click()}
          disabled={restoring}
          aria-busy={restoring}
        >
          <ClockCounterClockwiseIcon size={22} aria-hidden="true" />
          {restoring ? copy.more.restoreRunning : copy.more.restoreButton}
        </Button>
      </section>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          void chooseFile(event.target.files?.[0])
          // The same file can be chosen again later.
          event.target.value = ''
        }}
      />
      {toRestore && (
        <ConfirmDialog
          title={copy.more.restoreTitle}
          message={fill(copy.more.restoreMessage, {
            data: toRestore.exportedAt ? formatDayMonthInstant(new Date(toRestore.exportedAt)) : '?',
            spese: toRestore.expenses.length,
            categorie: toRestore.categories.length,
            ricorrenti: toRestore.recurring.length,
            eventi: toRestore.events.length,
          })}
          confirmLabel={copy.more.restoreConfirm}
          cancelLabel={copy.expense.cancel}
          onConfirm={() => void restore(toRestore)}
          onCancel={() => setToRestore(null)}
        >
          {photosEnabled && <p className={styles.muted}>{copy.more.restorePhotosNote}</p>}
        </ConfirmDialog>
      )}
    </>
  )
}

/** Altro › Backup e ripristino. */
export function BackupScreen() {
  return (
    <SettingsPage title={copy.more.backup}>
      <BackupCard />
    </SettingsPage>
  )
}
