import {
  ArrowSquareOutIcon,
  CaretRightIcon,
  ClockCounterClockwiseIcon,
  DownloadSimpleIcon,
} from '@phosphor-icons/react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useCurrentUser } from '../../auth/auth-context'
import { DRIVE_LATE_DAYS } from '../../backup/format'
import { nextReminder } from '../../backup/reminder'
import {
  MAX_REMINDER_DAYS,
  setBackupReminder,
  setDriveBackup,
  useBackupSettings,
  type BackupSettings,
} from '../../backup/settings'
import { useManualBackup } from '../../backup/useManualBackup'
import { Button } from '../../components/Button'
import { Chip } from '../../components/Chip'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Switch } from '../../components/Switch'
import { useToast } from '../../components/toast-context'
import { HOUSES } from '../../config/allowlist'
import { copy, fill } from '../../copy/it'
import { useData } from '../../data/data-context'
import { householdId } from '../../data/refs'
import { loadReportsStatus, type ReportsStatus } from '../../data/reports'
import { NotABackupError, parseBackup, type BackupFile } from '../../data/restorePlan'
import { photosEnabled } from '../../firebase/config'
import { daysBetween, formatDayMonthInstant, formatShortDate, romeYmd } from '../../lib/dates'
import styles from '../MoreScreen.module.css'
import own from './BackupScreen.module.css'
import { SettingsPage } from './SettingsPage'

/** Undefined while loading, or when it can't be read. */
function useReportsStatus(): ReportsStatus | null | undefined {
  const [status, setStatus] = useState<ReportsStatus | null | undefined>(undefined)
  useEffect(() => {
    let active = true
    loadReportsStatus()
      .then((loaded) => active && setStatus(loaded))
      .catch((error: unknown) => console.warn('Could not read meta/reports', error))
    return () => {
      active = false
    }
  }, [])
  return status
}

/** What the script is doing about it: the last copy, or what is missing to have one. */
function DriveStatus({ on, status, guest }: { on: boolean; status: ReportsStatus | null; guest: boolean }) {
  const { today } = useData()
  if (!status?.canBackup) {
    if (guest) return <p className={styles.muted}>{copy.backup.driveNeedsOwner}</p>
    return (
      <>
        <p className={styles.muted}>{status ? copy.backup.driveNeedsScript : copy.backup.driveNoScript}</p>
        <Link to="/altro/report" className={own.link}>
          {copy.backup.driveGoToReports}
          <CaretRightIcon size={16} weight="bold" aria-hidden="true" />
        </Link>
      </>
    )
  }
  const last = status.backup
  if (!last) return on ? <p className={styles.muted}>{copy.backup.driveWaiting}</p> : null
  const day = romeYmd(last.at)
  return (
    <>
      <p className={styles.muted}>
        {fill(copy.backup.driveLast, { data: formatShortDate(day), n: last.expenses.toLocaleString('it-IT') })}
      </p>
      {on && daysBetween(day, today) > DRIVE_LATE_DAYS && (
        <p className={own.warning} role="alert">
          {copy.backup.driveLate}
        </p>
      )}
      <a className={own.link} href={last.url} target="_blank" rel="noopener noreferrer">
        {copy.backup.driveOpen}
        <ArrowSquareOutIcon size={16} aria-hidden="true" />
      </a>
    </>
  )
}

function DriveCard({ settings, save }: { settings: BackupSettings; save: (write: Promise<void>) => void }) {
  const user = useCurrentUser()
  const guest = householdId() !== HOUSES[0].id
  const status = useReportsStatus()
  return (
    <section className={styles.card} aria-labelledby="backup-drive">
      <h2 id="backup-drive" className={styles.heading}>
        {copy.backup.driveTitle}
      </h2>
      <Switch
        label={copy.backup.driveSwitch}
        hint={copy.backup.driveHint}
        checked={settings.drive}
        onChange={(on) => save(setDriveBackup(settings, on, user.uid))}
      />
      {guest && <p className={styles.muted}>{copy.backup.driveGuest}</p>}
      {status !== undefined && <DriveStatus on={settings.drive} status={status} guest={guest} />}
    </section>
  )
}

const PRESETS = [
  { days: 7, label: copy.backup.reminderWeek },
  { days: 30, label: copy.backup.reminderMonth },
  { days: 90, label: copy.backup.reminderQuarter },
]

/** Every so many days: the usual ones, or any number. */
function ReminderInterval({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  const isPreset = PRESETS.some((p) => p.days === days)
  const [custom, setCustom] = useState(!isPreset)
  const [text, setText] = useState(String(days))
  const inputId = useId()

  function typed(value: string) {
    setText(value)
    const n = Number(value)
    if (Number.isInteger(n) && n >= 1 && n <= MAX_REMINDER_DAYS && n !== days) onChange(n)
  }

  return (
    <>
      <div className={own.presets} role="group" aria-label={copy.backup.reminderEvery}>
        {PRESETS.map((preset) => (
          <Chip
            key={preset.days}
            selected={!custom && preset.days === days}
            onClick={() => {
              setCustom(false)
              setText(String(preset.days))
              if (preset.days !== days) onChange(preset.days)
            }}
          >
            {preset.label}
          </Chip>
        ))}
        <Chip selected={custom} onClick={() => setCustom(true)}>
          {copy.backup.reminderCustom}
        </Chip>
      </div>
      {custom && (
        <label htmlFor={inputId} className={own.days}>
          {copy.backup.reminderDays}
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_REMINDER_DAYS}
            value={text}
            onChange={(event) => typed(event.target.value)}
            onBlur={() => setText(String(days))}
          />
        </label>
      )}
    </>
  )
}

function ManualCard({ settings, save }: { settings: BackupSettings; save: (write: Promise<void>) => void }) {
  const user = useCurrentUser()
  const { today } = useData()
  const { running, download } = useManualBackup(settings)
  const next = nextReminder(settings)
  return (
    <section className={styles.card} aria-labelledby="backup-manual">
      <h2 id="backup-manual" className={styles.heading}>
        {copy.backup.manualTitle}
      </h2>
      <p className={styles.muted}>{copy.backup.manualHint}</p>
      <Button variant="soft" block onClick={download} disabled={running} aria-busy={running}>
        <DownloadSimpleIcon size={22} aria-hidden="true" />
        {running ? copy.more.backupRunning : copy.backup.manualButton}
      </Button>
      <p className={styles.muted}>
        {settings.lastManualAt
          ? fill(copy.backup.manualLast, { data: formatShortDate(romeYmd(settings.lastManualAt)) })
          : copy.backup.manualNever}
      </p>
      <Switch
        label={copy.backup.reminderSwitch}
        hint={copy.backup.reminderHint}
        checked={settings.reminderDays !== null}
        onChange={(on) => save(setBackupReminder(settings, on ? 30 : null, user.uid))}
      />
      {settings.reminderDays !== null && (
        <>
          <ReminderInterval
            days={settings.reminderDays}
            onChange={(days) => save(setBackupReminder(settings, days, user.uid))}
          />
          {next && (
            <p className={styles.muted} role="status">
              {next > today ? fill(copy.backup.reminderNext, { data: formatShortDate(next) }) : copy.backup.reminderNow}
            </p>
          )}
        </>
      )}
    </section>
  )
}

function RestoreCard() {
  const user = useCurrentUser()
  const { showToast } = useToast()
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

  return (
    <>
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
  const settings = useBackupSettings()
  const { showToast } = useToast()

  function save(write: Promise<void>) {
    write.catch((error: unknown) => {
      console.warn('Backup settings rejected', error)
      showToast(copy.backup.refused, 'error')
    })
  }

  return (
    <SettingsPage title={copy.more.backup} intro={copy.backup.intro}>
      {settings ? (
        <>
          <DriveCard settings={settings} save={save} />
          <ManualCard settings={settings} save={save} />
        </>
      ) : (
        <p className={styles.muted}>{copy.backup.loading}</p>
      )}
      <RestoreCard />
    </SettingsPage>
  )
}
