import { DownloadSimpleIcon, FloppyDiskIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import styles from '../balance/BalancesReminderCard.module.css'
import { safeLocalStorage } from '../budget/budget'
import { Button } from '../components/Button'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { addDaysYmd, formatShortDate, romeYmd } from '../lib/dates'
import { reminderDue, SNOOZE_DAYS } from './reminder'
import { useBackupSettings } from './settings'
import { useManualBackup } from './useManualBackup'

const SNOOZED = 'sossoldi:backup-snoozed-until'

/**
 * Home: time to download the backup file, if the house asked to be reminded
 * (Altro › Backup e ripristino). Gone for everyone once one downloads it;
 * "Più tardi" hides it on this phone for a few days.
 */
export function BackupReminderCard() {
  const { today } = useData()
  const settings = useBackupSettings()
  const { running, download } = useManualBackup(settings)
  const [snoozedUntil, setSnoozedUntil] = useState(() => safeLocalStorage()?.getItem(SNOOZED) ?? null)
  if (!settings || !reminderDue(settings, today, snoozedUntil)) return null

  function snooze() {
    const until = addDaysYmd(today, SNOOZE_DAYS)
    try {
      safeLocalStorage()?.setItem(SNOOZED, until)
    } catch {
      // Storage blocked: quiet until the app restarts.
    }
    setSnoozedUntil(until)
  }

  return (
    <section className={styles.card} aria-labelledby="backup-reminder">
      <h2 id="backup-reminder" className={styles.title}>
        <FloppyDiskIcon size={26} weight="duotone" aria-hidden="true" />
        {copy.backup.dueTitle}
      </h2>
      <p className={styles.line}>
        {settings.lastManualAt
          ? fill(copy.backup.dueLast, { data: formatShortDate(romeYmd(settings.lastManualAt)) })
          : copy.backup.dueNever}
      </p>
      <div className={styles.buttons}>
        <Button onClick={download} disabled={running} aria-busy={running}>
          <DownloadSimpleIcon size={20} aria-hidden="true" />
          {running ? copy.more.backupRunning : copy.backup.manualButton}
        </Button>
        <Button variant="ghost" onClick={snooze}>
          {copy.backup.dueLater}
        </Button>
      </div>
    </section>
  )
}
