import {
  ArrowSquareOutIcon,
  CaretLeftIcon,
  DownloadSimpleIcon,
  FileXlsIcon,
  FolderOpenIcon,
  WarningIcon,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { Skeleton } from '../components/Skeleton'
import { HOUSES } from '../config/allowlist'
import { copy, fill } from '../copy/it'
import { householdId } from '../data/refs'
import { loadReportsStatus, type ReportLink, type ReportsStatus } from '../data/reports'
import { sheetExportUrl } from '../data/sheetExport'
import { photosEnabled } from '../firebase/config'
import { ScriptCard } from '../reports/ScriptCard'
import styles from './ReportsScreen.module.css'

const DATE_TIME = new Intl.DateTimeFormat('it-IT', {
  timeZone: 'Europe/Rome',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

type Loaded = { state: 'loading' } | { state: 'error' } | { state: 'ready'; status: ReportsStatus | null }

const FORMATS = [
  { format: 'xlsx', label: copy.reportsScreen.downloadExcel },
  { format: 'pdf', label: copy.reportsScreen.downloadPdf },
] as const

/** Excel / PDF copies of a report, to keep wherever one likes. */
function Downloads({ report }: { report: ReportLink }) {
  const links = FORMATS.map((f) => ({ ...f, href: sheetExportUrl(report.url, f.format) }))
  if (links.some((l) => !l.href)) return null
  return (
    <p className={styles.downloads}>
      <span className={styles.muted}>{copy.reportsScreen.download}</span>
      {links.map(({ format, label, href }) => (
        <a
          key={format}
          className={styles.download}
          href={href ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={fill(copy.reportsScreen.downloadLabel, { report: report.label, formato: label })}
        >
          <DownloadSimpleIcon size={18} aria-hidden="true" />
          {label}
        </a>
      ))}
    </p>
  )
}

function ReportCard({ heading, report }: { heading: string; report: ReportLink | null }) {
  return (
    <section className={styles.card}>
      <h2 className={styles.heading}>{heading}</h2>
      {report ? (
        <>
          <p className={styles.name}>{report.label}</p>
          <p className={styles.muted}>
            {fill(copy.reportsScreen.generatedAt, { data: DATE_TIME.format(report.generatedAt) })}
            {report.expenses !== null &&
              ` · ${fill(copy.reportsScreen.details, { spese: report.expenses, scontrini: report.receipts ?? 0 })}`}
          </p>
          <a className={styles.button} href={report.url} target="_blank" rel="noopener noreferrer">
            <FileXlsIcon size={20} aria-hidden="true" />
            {copy.reportsScreen.open}
            <ArrowSquareOutIcon size={16} aria-hidden="true" />
          </a>
          <Downloads report={report} />
        </>
      ) : (
        <p className={styles.muted}>{copy.reportsScreen.none}</p>
      )}
    </section>
  )
}

export function ReportsScreen() {
  // Another house's reports live in the owner's Drive, shared with it.
  const guest = householdId() !== HOUSES[0].id
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    loadReportsStatus()
      .then((status) => active && setLoaded({ state: 'ready', status }))
      .catch((error: unknown) => {
        console.warn('Could not read meta/reports', error)
        if (active) setLoaded({ state: 'error' })
      })
    return () => {
      active = false
    }
  }, [attempt])

  const status = loaded.state === 'ready' ? loaded.status : null

  return (
    <Screen>
      <Link to="/altro" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.reportsScreen.back}
      </Link>
      <h1 className={styles.title}>{copy.reportsScreen.title}</h1>
      <p className={styles.intro}>{photosEnabled ? copy.reportsScreen.intro : copy.reportsScreen.introNoPhotos}</p>

      {loaded.state === 'loading' ? (
        <Skeleton width="100%" height={140} />
      ) : loaded.state === 'error' ? (
        <p className={styles.muted}>
          {copy.reportsScreen.loadFailed}{' '}
          <button type="button" className={styles.linkButton} onClick={() => setAttempt((a) => a + 1)}>
            {copy.reportsScreen.retry}
          </button>
        </p>
      ) : !status ? (
        <>
          <EmptyState
            icon={<FolderOpenIcon size={48} weight="duotone" />}
            title={copy.reportsScreen.emptyTitle}
            line={guest ? copy.reportsScreen.emptyGuest : copy.reportsScreen.empty}
          />
          {!guest && <ScriptCard installed={false} version={null} />}
        </>
      ) : (
        <>
          {status.fromCache && <p className={styles.muted}>{copy.reportsScreen.offline}</p>}
          {status.lastError && (
            <section className={`${styles.card} ${styles.error}`} role="alert">
              <h2 className={styles.heading}>
                <WarningIcon size={20} weight="fill" aria-hidden="true" /> {copy.reportsScreen.error}
              </h2>
              <p>
                {fill(copy.reportsScreen.errorAt, {
                  lavoro: copy.reportsScreen.jobs[status.lastError.job],
                  data: DATE_TIME.format(status.lastError.at),
                  errore: status.lastError.message,
                })}
              </p>
              <p className={styles.muted}>{guest ? copy.reportsScreen.errorHintGuest : copy.reportsScreen.errorHint}</p>
            </section>
          )}
          {status.folderUrl && (
            <a className={`${styles.card} ${styles.folder}`} href={status.folderUrl} target="_blank" rel="noopener noreferrer">
              <FolderOpenIcon size={28} weight="duotone" aria-hidden="true" />
              <span>{copy.reportsScreen.folder}</span>
              <ArrowSquareOutIcon size={18} aria-hidden="true" />
            </a>
          )}
          {status.folderUrl && guest && <p className={styles.muted}>{copy.reportsScreen.guestFolderHint}</p>}
          <ReportCard heading={copy.reportsScreen.monthly} report={status.monthly} />
          <ReportCard heading={copy.reportsScreen.yearly} report={status.yearly} />
          {status.recurringAt && (
            <section className={styles.card}>
              <h2 className={styles.heading}>{copy.reportsScreen.recurring}</h2>
              <p className={styles.muted}>
                {fill(copy.reportsScreen.recurringAt, { data: DATE_TIME.format(status.recurringAt) })}
              </p>
            </section>
          )}
          {!guest && !status.fromCache && <ScriptCard installed version={status.scriptVersion} />}
        </>
      )}
    </Screen>
  )
}
