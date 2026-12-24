import { householdId } from '../data/refs'
import { loadReportsStatus } from '../data/reports'
import { historyInfo } from '../history/store'
import { savesWaiting, refusedCount } from '../outbox/store'
import { refusedWritesCount, writesWaiting } from '../outbox/track'
import { listJobs } from '../receipts/queue'
import { SCRIPT_VERSION } from '../reports/script'
import { HOUSES } from '../config/allowlist'
import { VERSION } from '../updates/news'
import { readLog, type LogEntry } from './log'
import { serverContact } from './server'

/** Everything Altro › Stato knows. Null = couldn't be found out. */
export interface AppState {
  at: number
  version: number
  online: boolean
  connected: boolean
  lastServer: number | null
  waiting: number
  refused: number
  photos: number | null
  history: { count: number; complete: boolean; syncedAt: number } | null
  spaceBytes: number | null
  /** What the Google script last wrote; null = no script, undefined = not known. */
  script:
    | { recurringAt: number | null; backupAt: number | null; failedJob: string | null; upToDate: boolean }
    | null
    | undefined
  firstHouse: boolean
  errors: LogEntry[]
}

/** One thing that can't be read doesn't hide the others; nor does it keep them waiting. */
async function attempt<T>(work: () => Promise<T>, ms = 4000): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<undefined>((resolve) => (timer = setTimeout(() => resolve(undefined), ms)))
  try {
    return await Promise.race([work(), late])
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

/** The same with a value at once: before the sign-in there is no house, and it throws. */
function now<T>(read: () => T, otherwise: T): T {
  try {
    return read()
  } catch {
    return otherwise
  }
}

export async function readState(): Promise<AppState> {
  const [jobs, history, space, script] = await Promise.all([
    attempt(listJobs),
    attempt(historyInfo),
    attempt(async () => (await navigator.storage.estimate()).usage),
    attempt(loadReportsStatus),
  ])
  const { connected, last } = now(serverContact, { connected: false, last: null })
  return {
    at: Date.now(),
    version: VERSION,
    online: navigator.onLine,
    connected,
    lastServer: last,
    waiting: now(() => savesWaiting() + writesWaiting(), 0),
    refused: now(() => refusedCount() + refusedWritesCount(), 0),
    photos: jobs ? jobs.filter((j) => j.kind === 'upload').length : null,
    history: history ?? null,
    spaceBytes: space ?? null,
    script: script && {
      recurringAt: script.recurringAt?.getTime() ?? null,
      backupAt: script.backup?.at.getTime() ?? null,
      failedJob: script.lastError?.job ?? null,
      upToDate: script.scriptVersion === SCRIPT_VERSION,
    },
    firstHouse: now(() => householdId() === HOUSES[0]?.id, false),
    errors: readLog(),
  }
}
