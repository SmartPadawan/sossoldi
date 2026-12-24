import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CopyIcon,
  PaperPlaneTiltIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '../../components/Button'
import { Skeleton } from '../../components/Skeleton'
import { useToast } from '../../components/toast-context'
import { copy, fill } from '../../copy/it'
import { reportText, thisDevice } from '../../diagnostics/report'
import { readState, type AppState } from '../../diagnostics/state'
import { downloadHistoryAgain } from '../../history/store'
import { onOutboxChange } from '../../outbox/store'
import { onWritesChange } from '../../outbox/track'
import { onQueueChange } from '../../receipts/queue'
import styles from '../MoreScreen.module.css'
import { SettingsPage } from './SettingsPage'
import own from './StatusScreen.module.css'

const DATE_TIME = new Intl.DateTimeFormat('it-IT', {
  timeZone: 'Europe/Rome',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

const when = (ms: number | null) => (ms ? DATE_TIME.format(ms) : copy.status.never)
const some = (n: number, one: string, many: string) => (n === 1 ? one : fill(many, { n }))

/** What deserves a look, the most serious first. */
function problems(state: AppState): string[] {
  const t = copy.status
  const list: string[] = []
  if (state.refused > 0) list.push(some(state.refused, t.refusedOne, t.refused))
  if (!state.online) list.push(t.offline)
  if (state.waiting > 0) list.push(some(state.waiting, t.waitingOne, t.waiting))
  if (state.photos) list.push(some(state.photos, t.photosOne, t.photos))
  if (state.script?.failedJob) list.push(t.script)
  if (state.history && state.history.count > 0 && !state.history.complete) list.push(t.history)
  return list
}

function rows(state: AppState): [label: string, value: string][] {
  const t = copy.status
  const { history, script } = state
  return [
    [t.rows.version, String(state.version)],
    [
      t.rows.server,
      state.connected
        ? t.serverNow
        : state.lastServer
          ? fill(t.serverLast, { data: when(state.lastServer) })
          : t.serverNever,
    ],
    [t.rows.waiting, state.waiting === 0 ? t.nothing : String(state.waiting)],
    [t.rows.photos, state.photos === null ? t.unknown : state.photos === 0 ? t.nothing : String(state.photos)],
    [
      t.rows.history,
      !history
        ? t.unknown
        : history.complete
          ? String(history.count)
          : history.count === 0
            ? t.historyNone
            : fill(t.historyPartial, { n: history.count }),
    ],
    ...(history?.syncedAt ? [[t.rows.checked, when(history.syncedAt)] as [string, string]] : []),
    [
      t.rows.space,
      state.spaceBytes === null ? t.unknown : `${Math.max(1, Math.round(state.spaceBytes / 1_048_576))} MB`,
    ],
    ...(script ? [[t.rows.recurring, when(script.recurringAt)] as [string, string]] : []),
  ]
}

/** Altro › Stato dell'app: is everything saved, what went wrong lately, and a report to send. */
export function StatusScreen() {
  const { showToast } = useToast()
  const [state, setState] = useState<AppState | null>(null)
  const [repairing, setRepairing] = useState(false)

  const refresh = useCallback(() => {
    void readState().then(setState)
  }, [])

  useEffect(() => {
    refresh()
    const stops = [onOutboxChange(refresh), onWritesChange(refresh), onQueueChange(refresh)]
    for (const type of ['online', 'offline'] as const) window.addEventListener(type, refresh)
    const timer = setInterval(refresh, 15_000)
    return () => {
      for (const stop of stops) stop()
      for (const type of ['online', 'offline'] as const) window.removeEventListener(type, refresh)
      clearInterval(timer)
    }
  }, [refresh])

  const text = state && reportText(state, thisDevice())

  async function copyReport() {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      showToast(copy.status.copied, 'success')
    } catch (error) {
      console.warn('Clipboard not available', error)
      showToast(copy.status.copyFailed, 'error')
    }
  }

  async function shareReport() {
    if (!text) return
    try {
      await navigator.share({ title: copy.status.title, text })
    } catch (error) {
      // Closed without choosing anybody: fine.
      if ((error as Error | null)?.name !== 'AbortError') await copyReport()
    }
  }

  async function repair() {
    setRepairing(true)
    try {
      showToast(fill(copy.status.repairDone, { n: await downloadHistoryAgain() }), 'success')
    } catch (error) {
      console.warn('History not downloaded again', error)
      showToast(copy.status.repairFailed, 'error')
    } finally {
      setRepairing(false)
      refresh()
    }
  }

  const look = state ? problems(state) : []
  return (
    <SettingsPage title={copy.status.title}>
      {!state ? (
        <Skeleton width="100%" height={200} />
      ) : (
        <section className={styles.card} aria-labelledby="status-verdict">
          <h2 id="status-verdict" className={`${styles.heading} ${own.verdict}`}>
            {look.length === 0 ? (
              <CheckCircleIcon size={28} weight="fill" className={own.fine} aria-hidden="true" />
            ) : (
              <WarningCircleIcon size={28} weight="fill" className={own.attention} aria-hidden="true" />
            )}
            {look.length === 0 ? copy.status.fine : copy.status.attention}
          </h2>
          {look.length === 0 ? (
            <p className={styles.muted}>{copy.status.fineLine}</p>
          ) : (
            <ul className={own.problems}>
              {look.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {state && (
        <>
          <section className={styles.card} aria-labelledby="status-details">
            <h2 id="status-details" className={styles.heading}>
              {copy.status.details}
            </h2>
            <dl className={own.rows}>
              {rows(state).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className={styles.card} aria-labelledby="status-errors">
            <h2 id="status-errors" className={styles.heading}>
              {copy.status.errors}
            </h2>
            {state.errors.length === 0 ? (
              <p className={styles.muted}>{copy.status.errorsNone}</p>
            ) : (
              <>
                <p className={styles.muted}>{copy.status.errorsHint}</p>
                <ul className={own.errors}>
                  {state.errors.slice(0, 5).map((e) => (
                    <li key={`${e.at}-${e.text}`}>
                      <time dateTime={new Date(e.at).toISOString()}>{when(e.at)}</time>
                      <span>{e.times > 1 ? fill(copy.status.times, { testo: e.text, n: e.times }) : e.text}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className={styles.card} aria-labelledby="status-report">
            <h2 id="status-report" className={styles.heading}>
              {copy.status.report}
            </h2>
            <p className={styles.muted}>{copy.status.reportHint}</p>
            {'share' in navigator && (
              <Button block onClick={() => void shareReport()}>
                <PaperPlaneTiltIcon size={20} aria-hidden="true" />
                {copy.status.share}
              </Button>
            )}
            <Button variant="soft" block onClick={() => void copyReport()}>
              <CopyIcon size={20} aria-hidden="true" />
              {copy.status.copy}
            </Button>
            <details className={own.preview}>
              <summary>{copy.status.preview}</summary>
              <pre tabIndex={0}>{text}</pre>
            </details>
          </section>

          <section className={styles.card} aria-labelledby="status-repair">
            <h2 id="status-repair" className={styles.heading}>
              {copy.status.repair}
            </h2>
            <p className={styles.muted}>{copy.status.repairHint}</p>
            <Button variant="soft" block onClick={() => void repair()} disabled={repairing} aria-busy={repairing}>
              <ArrowsClockwiseIcon size={20} aria-hidden="true" />
              {repairing ? copy.status.repairRunning : copy.status.repairButton}
            </Button>
          </section>
        </>
      )}
    </SettingsPage>
  )
}
