import { useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { downloadFile, mustShare, shareFile } from '../lib/saveFile'
import { backupFileName } from './format'
import { noteManualBackup, type BackupSettings } from './settings'

/** Downloads the file with everything, and notes it for the reminder (both people's). */
export function useManualBackup(settings: BackupSettings | null) {
  const user = useCurrentUser()
  const { today } = useData()
  const { showToast } = useToast()
  const [running, setRunning] = useState(false)

  async function download() {
    setRunning(true)
    try {
      const { buildBackup, backupFile } = await import('../data/backup')
      const backup = await buildBackup()
      const file = backupFile(backup, backupFileName(today))
      const saved = () => {
        // An incomplete file doesn't count: the reminder stays.
        if (backup.fromCache) showToast(copy.more.backupOffline, 'warning')
        else if (settings)
          noteManualBackup(settings, user.uid).catch((error: unknown) => console.warn('Backup date not saved', error))
      }
      if (mustShare(file)) {
        // Reading everything took a while, and sharing wants a fresh tap.
        showToast(copy.more.backupReady, 'success', {
          label: copy.more.backupSave,
          durationMs: 60_000,
          onAction: () => {
            shareFile(file)
              .then((done) => done && saved())
              .catch((error: unknown) => {
                console.warn('Backup not shared', error)
                showToast(copy.more.backupFailed, 'error')
              })
          },
        })
        return
      }
      downloadFile(file)
      showToast(fill(copy.more.backupDone, { n: backup.expenses.length, file: file.name }), 'success')
      saved()
    } catch (error) {
      console.warn('Backup failed', error)
      showToast(copy.more.backupFailed, 'error')
    } finally {
      setRunning(false)
    }
  }

  return { running, download: () => void download() }
}
