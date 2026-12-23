import { z } from 'zod'
import bundled from '../../novita.json'
import { safeLocalStorage } from '../budget/budget'
import { HOUSES } from '../config/allowlist'

/**
 * What's new (novita.json, newest first). An installation is a copy (fork)
 * of the upstream repository: its owner decides when to update it, so the
 * app reads the upstream file and says when there is something newer.
 */
const newsSchema = z.array(
  z.object({
    numero: z.number().int(),
    data: z.string(),
    titolo: z.string(),
    punti: z.array(z.string()),
    /** Something to do by hand after updating. */
    azione: z.string().optional(),
  }),
)

export type News = z.infer<typeof newsSchema>[number]

export const NEWS: readonly News[] = newsSchema.parse(bundled)
/** The version of this app: the number of its latest news. */
export const VERSION = NEWS[0].numero

export const UPSTREAM = 'SmartPadawan/sossoldi'
const UPSTREAM_NEWS = `https://raw.githubusercontent.com/${UPSTREAM}/main/novita.json`
/** This copy's repository, "owner/name" (given by GitHub when publishing). */
export const REPOSITORY = import.meta.env.VITE_REPOSITORY ?? ''

const KEY = 'sossoldi:novita'
const CHECK_EVERY_MS = 12 * 60 * 60 * 1000

/** News of the versions after `version`, newest first; none if the text can't be read. */
export function newerThan(version: number, news: unknown): News[] {
  const parsed = newsSchema.safeParse(news)
  return parsed.success ? parsed.data.filter((n) => n.numero > version) : []
}

/** Only a copy can be behind, and only its owner's house can do something about it. */
export function canUpdate(householdId: string, repository = REPOSITORY): boolean {
  return Boolean(repository) && repository.toLowerCase() !== UPSTREAM.toLowerCase() && householdId === HOUSES[0]?.id
}

interface Seen {
  at: number
  news: unknown
}

function lastSeen(): Seen | null {
  try {
    return JSON.parse(safeLocalStorage()?.getItem(KEY) ?? 'null') as Seen | null
  } catch {
    return null
  }
}

/** The news still to install, as far as this phone knows. */
export function knownUpdates(): News[] {
  return newerThan(VERSION, lastSeen()?.news)
}

/** Looks upstream at most twice a day; offline or on errors keeps what it knew. */
export async function checkUpdates(now = Date.now()): Promise<News[]> {
  const seen = lastSeen()
  if (navigator.onLine && !(seen && now - seen.at < CHECK_EVERY_MS && now >= seen.at)) {
    try {
      const response = await fetch(UPSTREAM_NEWS, { cache: 'no-cache', signal: AbortSignal.timeout(10_000) })
      if (response.ok) safeLocalStorage()?.setItem(KEY, JSON.stringify({ at: now, news: await response.json() }))
    } catch (error) {
      console.warn('Could not look for a new version', error)
    }
  }
  return knownUpdates()
}
