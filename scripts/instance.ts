// What makes an installation of So'ssoldi "yours": the authorized emails and
// the Firebase project. None of it is in the repository, so that every copy
// can receive updates without conflicts. Used by prepare-deploy.ts.
import { emailFingerprint } from '../src/config/fingerprint.ts'
import type { LocalDay } from '../src/insights/localDay.types.ts'

export interface HouseEmails {
  id: string
  emails: string[]
}

const DEFAULT_HOUSE = 'casa'
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/

/**
 * Reads the secret EMAIL_AUTORIZZATE. Just emails for a single house:
 *   la-tua-email@gmail.com, altra-email@gmail.com
 * or one line per house, the owner's first:
 *   casa: la-tua-email@gmail.com, altra-email@gmail.com
 *   amici: email-amici@gmail.com
 * Errors are in Italian and never quote an email: logs may be public.
 */
export function parseHouses(text: string): HouseEmails[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line && !line.startsWith('#'))
  const named = lines.filter((line) => line.includes(':')).length
  if (named > 0 && named < lines.length) {
    throw new Error(
      'EMAIL_AUTORIZZATE: ci sono righe con il nome della casa e righe senza. Scrivi "nome: email, email" in ogni riga.',
    )
  }
  const rows = named > 0 ? lines : lines.length > 0 ? [`${DEFAULT_HOUSE}: ${lines.join(' ')}`] : []
  const houses = rows.map((row, i) => {
    const colon = row.indexOf(':')
    const id = row.slice(0, colon).trim()
    if (!/^[a-z0-9]{1,40}$/.test(id)) {
      throw new Error(
        `EMAIL_AUTORIZZATE, riga ${i + 1}: il nome della casa può avere solo lettere senza accenti e numeri, senza spazi.`,
      )
    }
    const emails = row
      .slice(colon + 1)
      .split(/[\s,;]+/)
      .filter(Boolean)
    if (emails.length === 0) throw new Error(`EMAIL_AUTORIZZATE, riga ${i + 1}: nessuna email.`)
    emails.forEach((email, n) => {
      if (!EMAIL.test(email))
        throw new Error(`EMAIL_AUTORIZZATE, riga ${i + 1}: la ${n + 1}ª email non è scritta bene.`)
    })
    return { id, emails }
  })
  if (houses.length === 0) throw new Error('EMAIL_AUTORIZZATE è vuoto: scrivi le email che possono entrare.')
  if (new Set(houses.map((h) => h.id)).size < houses.length) {
    throw new Error('EMAIL_AUTORIZZATE: due righe hanno lo stesso nome di casa. Metti le email sulla stessa riga.')
  }
  const all = houses.flatMap((h) => h.emails)
  if (new Set(all).size < all.length) throw new Error('EMAIL_AUTORIZZATE: la stessa email è scritta due volte.')
  return houses
}

/** VITE_HOUSES for the app (read by src/config/allowlist.ts). */
export function housesForApp(houses: HouseEmails[]): string {
  return houses.map((h) => `${h.id}:${h.emails.map(emailFingerprint).join(',')}`).join(';')
}

/**
 * Reads the optional secret FESTA_LOCALE, the local patron's day:
 *   07/12
 *   Buon Sant'Ambrogio, {nome}!
 *   Segnata. Panettone compreso?
 * The date (day/month), then one line per joke: those with {nome} greet in
 * Home, the others follow a saved expense.
 */
export function parseLocalDay(text: string): LocalDay | null {
  const [date, ...lines] = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  if (!date) return null
  const match = date.match(/^(\d{1,2})\/(\d{1,2})$/)
  const [day, month] = match ? [Number(match[1]), Number(match[2])] : [0, 0]
  // 2028 is a leap year: 29/02 is a valid day.
  if (!match || month < 1 || day < 1 || month > 12 || day > new Date(Date.UTC(2028, month, 0)).getUTCDate()) {
    throw new Error('FESTA_LOCALE: la prima riga deve essere la data, giorno/mese (per esempio 07/12).')
  }
  const greeting = lines.filter((line) => line.includes('{nome}'))
  const saved = lines.filter((line) => !line.includes('{nome}'))
  if (greeting.length === 0 || saved.length === 0) {
    throw new Error(
      'FESTA_LOCALE: serve almeno una riga con {nome} (il saluto) e una senza (dopo aver salvato una spesa).',
    )
  }
  return { day: `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, greeting, saved }
}

const RULES_MAP = /(function householdOfEmail\(\)\s*\{\s*return\s*\{)([^}]*)(\})/

/** The email → house map in householdOfEmail() of a rules file. */
export function housesInRules(source: string): Map<string, string> {
  const body = source.match(RULES_MAP)?.[2]
  if (body === undefined) throw new Error('householdOfEmail() not found in the rules')
  return new Map([...body.matchAll(/'([^']+)'\s*:\s*'([^']+)'/g)].map((m) => [m[1], m[2]]))
}

/** The rules file with these houses in place of the invented ones. */
export function rulesWithHouses(source: string, houses: HouseEmails[]): string {
  housesInRules(source)
  const lines = houses.flatMap((h) => h.emails.map((email) => `        '${email}': '${h.id}'`))
  return source.replace(
    RULES_MAP,
    (_, open: string, _body, close: string) => `${open}\n${lines.join(',\n')}\n      ${close}`,
  )
}

export interface AccessChanges {
  added: number
  removed: number
  moved: number
  /** Houses with accounts today and none after publishing. */
  closed: string[]
}

/** What changes for whom, compared with the rules published now. */
export function accessChanges(published: Map<string, string>, next: Map<string, string>): AccessChanges {
  const open = new Set(next.values())
  const before = [...published]
  return {
    added: [...next.keys()].filter((email) => !published.has(email)).length,
    removed: before.filter(([email]) => !next.has(email)).length,
    moved: before.filter(([email, house]) => next.has(email) && next.get(email) !== house).length,
    closed: [...new Set(published.values())].filter((house) => !open.has(house)),
  }
}

export interface WebConfig {
  apiKey?: string
  projectId?: string
  storageBucket?: string
  messagingSenderId?: string
  appId?: string
}

/** The .env file of the published build. */
export function envFile(
  project: string,
  config: WebConfig,
  houses: HouseEmails[],
  localDay: LocalDay | null = null,
  repository = '',
): string {
  const values = {
    VITE_FIREBASE_API_KEY: config.apiKey,
    // The Hosting domain, NOT firebaseapp.com: sign-in stays first-party (SETUP.md §4).
    VITE_FIREBASE_AUTH_DOMAIN: `${project}.web.app`,
    VITE_FIREBASE_PROJECT_ID: project,
    // Empty: no photos (see photosEnabled in src/firebase/config.ts).
    VITE_FIREBASE_STORAGE_BUCKET: config.storageBucket,
    VITE_FIREBASE_MESSAGING_SENDER_ID: config.messagingSenderId,
    VITE_FIREBASE_APP_ID: config.appId,
    VITE_HOUSES: housesForApp(houses),
    // Which copy this is: the app links to it when there is an update.
    VITE_REPOSITORY: repository,
    // Encoded: quotes, # and $ mean something in a .env file.
    VITE_LOCAL_DAY: localDay ? encodeURIComponent(JSON.stringify(localDay)) : undefined,
  }
  return Object.entries(values)
    .map(([name, value]) => `${name}=${value ?? ''}\n`)
    .join('')
}

/** What a Google API answered, reduced to what matters here. */
export type Answer = 'ok' | 'missing' | 'unknown'

/**
 * Reads a failed Google API call: "missing" when the thing isn't there (404)
 * or its service was never turned on in the project; anything else is
 * "unknown" and must not be taken for an absence.
 */
export function readFailure(error: unknown): Answer {
  const response = (
    error as { response?: { status?: number; data?: { error?: { details?: { reason?: string }[] } } } } | null
  )?.response
  if (response?.status === 404) return 'missing'
  const reasons = (response?.data?.error?.details ?? []).map((d) => d.reason)
  return response?.status === 403 && reasons.includes('SERVICE_DISABLED') ? 'missing' : 'unknown'
}
