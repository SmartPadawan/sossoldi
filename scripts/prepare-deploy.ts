// Prepares what gets published for this installation. Run by GitHub Actions
// after check-deploy-key.mjs, before the build:
//
//   .env.production.local   Firebase web config + fingerprints of the emails
//   .instance/*.rules       the security rules with the real emails
//   firebase.deploy.json    firebase.json pointing at those rules
//
// All git-ignored. Needs GOOGLE_APPLICATION_CREDENTIALS (the service account
// key) and EMAIL_AUTORIZZATE; FESTA_LOCALE, FOTO and CASE_DA_CHIUDERE are
// optional. Never prints emails: on a public repository
// the logs are public.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { GoogleAuth } from 'google-auth-library'
import type { LocalDay } from '../src/insights/localDay.types.ts'
import {
  accessChanges,
  envFile,
  housesInRules,
  parseHouses,
  parseLocalDay,
  readFailure,
  rulesWithHouses,
  type Answer,
  type HouseEmails,
  type WebConfig,
} from './instance.ts'

const fail = (message: string): never => {
  console.log(`::error::${message}`)
  process.exit(1)
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
const statusOf = (error: unknown): number | undefined =>
  (error as { response?: { status?: number } } | null)?.response?.status

/** "amici" → "a…i" (5 caratteri): recognizable by the owner only. */
const hint = (id: string): string => `"${id[0]}…${id.at(-1)}" (${id.length} caratteri)`

const keyPath = process.env.GOOGLE_APPLICATION_CREDENTIALS
if (!keyPath) fail('Manca la chiave di pubblicazione (secret FIREBASE_SERVICE_ACCOUNT, SETUP.md passo 9).')
const project = (JSON.parse(readFileSync(keyPath as string, 'utf8')) as { project_id: string }).project_id

const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] })
async function get<T>(url: string): Promise<T> {
  const client = await auth.getClient()
  return (await client.request<T>({ url })).data
}

// ---- who may enter -----------------------------------------------------------

function readHouses(): HouseEmails[] {
  try {
    return parseHouses(process.env.EMAIL_AUTORIZZATE ?? '')
  } catch (error) {
    return fail(`${messageOf(error)} Si corregge nei secret del repository (SETUP.md, passo 12).`)
  }
}

const houses = readHouses()
if (process.env.GITHUB_ACTIONS) for (const email of houses.flatMap((h) => h.emails)) console.log(`::add-mask::${email}`)
console.log(`Accessi: ${houses.length} case, ${houses.flatMap((h) => h.emails).length} account.`)

function readLocalDay(): LocalDay | null {
  try {
    return parseLocalDay(process.env.FESTA_LOCALE ?? '')
  } catch (error) {
    return fail(`${messageOf(error)} Si corregge nei secret del repository (SETUP.md, passo 18).`)
  }
}

const localDay = readLocalDay()
console.log(localDay ? 'Festa locale: impostata.' : 'Festa locale: nessuna.')

/** The Firestore rules online now, or null at the first publication. */
async function publishedRules(): Promise<string | null> {
  const api = 'https://firebaserules.googleapis.com/v1'
  try {
    const release = await get<{ rulesetName: string }>(`${api}/projects/${project}/releases/cloud.firestore`)
    const ruleset = await get<{ source: { files: { content: string }[] } }>(`${api}/${release.rulesetName}`)
    return ruleset.source.files[0].content
  } catch (error) {
    if (statusOf(error) === 404) return null
    return fail(`Non riesco a leggere le regole pubblicate ora: ${messageOf(error)}. Riprova con "Re-run jobs".`)
  }
}

const firestoreRules = rulesWithHouses(readFileSync('firestore.rules', 'utf8'), houses)
const published = await publishedRules()
if (published === null) {
  console.log('Prima pubblicazione: nessuna regola precedente da confrontare.')
} else if (!published.includes('householdOfEmail')) {
  console.log('Le regole pubblicate ora non sono di questa app: nessun confronto.')
} else {
  const { added, removed, moved, closed } = accessChanges(housesInRules(published), housesInRules(firestoreRules))
  if (added + removed + moved === 0) console.log('Accessi identici a quelli pubblicati ora.')
  else console.log(`Rispetto a ora: ${added} account aggiunti, ${removed} tolti, ${moved} spostati di casa.`)
  // A misspelled house name would open a new, empty house: its people would
  // believe their data is lost. Closing one must be said out loud.
  const allowed = (process.env.CASE_DA_CHIUDERE ?? '').toLowerCase().split(/[\s,;]+/)
  const unexpected = closed.filter((id) => !allowed.includes(id))
  if (unexpected.length > 0) {
    fail(
      `Con questo elenco nessuno entrerebbe più nella casa ${unexpected.map(hint).join(', ')}, che oggi è in uso. ` +
        'Controlla il nome della casa in EMAIL_AUTORIZZATE (SETUP.md, passo 12). ' +
        'Se vuoi davvero chiuderla, scrivi il suo nome nel secret CASE_DA_CHIUDERE.',
    )
  }
}

// ---- is the Firebase project ready? -------------------------------------------

/** Everything still to do in the consoles, told together. */
const todo: string[] = []

async function check(url: string): Promise<{ answer: Answer; data?: Record<string, unknown> }> {
  try {
    return { answer: 'ok', data: await get<Record<string, unknown>>(url) }
  } catch (error) {
    const answer = readFailure(error)
    if (answer === 'unknown') console.log(`(controllo saltato: ${messageOf(error).slice(0, 200)})`)
    return { answer }
  }
}

const firebaseApi = 'https://firebase.googleapis.com/v1beta1'
const [apps, database, google, sites] = await Promise.all([
  check(`${firebaseApi}/projects/${project}/webApps`),
  check(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)`),
  check(`https://identitytoolkit.googleapis.com/admin/v2/projects/${project}/defaultSupportedIdpConfigs/google.com`),
  check(`https://firebasehosting.googleapis.com/v1beta1/projects/${project}/sites`),
])
const webApps = (apps.data?.apps ?? []) as { appId: string; displayName?: string }[]
if (apps.answer === 'ok' && webApps.length === 0) todo.push("registrare l'app web (passo 4)")
if (google.answer === 'missing' || (google.answer === 'ok' && google.data?.enabled !== true)) {
  todo.push("attivare l'accesso con Google (passo 5)")
}
if (database.answer === 'missing') todo.push('creare il database Firestore (passo 6)')
if (sites.answer === 'missing' || (sites.answer === 'ok' && !sites.data?.sites)) todo.push('attivare Hosting (passo 8)')
if (todo.length > 0) fail(`Nel progetto Firebase manca ancora: ${todo.join('; ')}. I passi sono in SETUP.md.`)
if (apps.answer !== 'ok') {
  fail("Non riesco a leggere il progetto Firebase. Controlla i ruoli dell'account di servizio (SETUP.md, passo 9.1).")
}
const webApp = webApps.find((a) => /ssoldi/i.test(a.displayName ?? '')) ?? webApps[0]
const config = await get<WebConfig>(`${firebaseApi}/projects/${project}/webApps/${webApp.appId}/config`)
if (!config.apiKey || !config.appId) fail("La configurazione dell'app web è incompleta (SETUP.md, passo 4).")
console.log(`Progetto Firebase pronto${webApps.length > 1 ? ` (${webApps.length} app web, ne uso una)` : ''}.`)

/**
 * The bucket for the photos; empty when Cloud Storage was never set up: the
 * app then works without photos. The web config names a bucket even when it
 * doesn't exist, so ask. In doubt, stop: photos must never disappear from
 * an installation that has them because of a hiccup.
 */
async function photoBucket(): Promise<string> {
  if (/^no$/i.test((process.env.FOTO ?? '').trim())) return ''
  const { answer, data } = await check(
    `https://firebasestorage.googleapis.com/v1alpha/projects/${project}/defaultBucket`,
  )
  if (answer === 'missing') return ''
  const name = (data?.bucket as { name?: string } | undefined)?.name?.split('/').pop()
  return (
    name ??
    fail(
      'Non riesco a capire se nel progetto c\'è lo spazio per le foto. Riprova con "Re-run jobs"; ' +
        'se non lo vuoi, crea il secret FOTO con valore "no" (SETUP.md, passo 7).',
    )
  )
}

config.storageBucket = await photoBucket()
console.log(config.storageBucket ? `Foto: sì, in ${config.storageBucket}` : 'Foto: no (per averle: SETUP.md, passo 7).')

// ---- files -------------------------------------------------------------------

mkdirSync('.instance', { recursive: true })
writeFileSync('.instance/firestore.rules', firestoreRules)
if (config.storageBucket) {
  writeFileSync('.instance/storage.rules', rulesWithHouses(readFileSync('storage.rules', 'utf8'), houses))
}

const firebaseJson = JSON.parse(readFileSync('firebase.json', 'utf8')) as {
  firestore: { rules: string }
  storage?: { rules: string }
}
firebaseJson.firestore.rules = '.instance/firestore.rules'
if (config.storageBucket) firebaseJson.storage = { rules: '.instance/storage.rules' }
else delete firebaseJson.storage
writeFileSync('firebase.deploy.json', JSON.stringify(firebaseJson, null, 2))
writeFileSync('.env.production.local', envFile(project, config, houses, localDay, process.env.GITHUB_REPOSITORY))
const targets = ['hosting', 'firestore:rules', 'firestore:indexes', ...(config.storageBucket ? ['storage'] : [])]
if (process.env.GITHUB_ENV) {
  writeFileSync(process.env.GITHUB_ENV, `FIREBASE_PROJECT=${project}\nDEPLOY_ONLY=${targets.join(',')}\n`, {
    flag: 'a',
  })
}
console.log(`Pronto per pubblicare su https://${project}.web.app`)
