// Prepares what gets published for this installation. Run by GitHub Actions
// after check-deploy-key.mjs, before the build:
//
//   .env.production.local   Firebase web config + fingerprints of the emails
//   .instance/*.rules       the security rules with the real emails
//   firebase.deploy.json    firebase.json pointing at those rules
//
// All git-ignored. Needs GOOGLE_APPLICATION_CREDENTIALS (the service account
// key) and EMAIL_AUTORIZZATE; FESTA_LOCALE is optional. Never prints emails: on a public repository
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
  rulesWithHouses,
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
    return fail(`${messageOf(error)} Si corregge nelle variabili del repository (SETUP.md, passo 18).`)
  }
}

const localDay = readLocalDay()
console.log(localDay ? `Festa locale: ${localDay.day}` : 'Festa locale: nessuna.')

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
        'Se vuoi davvero chiuderla, scrivi il suo nome nella variabile CASE_DA_CHIUDERE.',
    )
  }
}

// ---- Firebase web config -----------------------------------------------------

async function webConfig(): Promise<WebConfig> {
  const api = `https://firebase.googleapis.com/v1beta1/projects/${project}/webApps`
  try {
    const { apps = [] } = await get<{ apps?: { appId: string; displayName?: string }[] }>(api)
    const app = apps.find((a) => /ssoldi/i.test(a.displayName ?? '')) ?? apps[0]
    if (!app) return fail(`Nel progetto ${project} non c'è ancora un'app web: creala (SETUP.md, passo 4).`)
    console.log(`App web: ${app.appId}${apps.length > 1 ? ` (scelta tra ${apps.length})` : ''}`)
    return await get<WebConfig>(`${api}/${app.appId}/config`)
  } catch (error) {
    return fail(
      `Non riesco a leggere la configurazione Firebase di ${project}: ${messageOf(error)}. ` +
        "Controlla i ruoli dell'account di servizio (SETUP.md, passo 9.1).",
    )
  }
}

const config = await webConfig()
if (!config.apiKey || !config.appId)
  fail(`La configurazione dell'app web di ${project} è incompleta (SETUP.md, passo 4).`)
if (!config.storageBucket) fail(`Nel progetto ${project} manca Cloud Storage: crealo (SETUP.md, passo 7).`)
console.log(`Archivio foto: ${config.storageBucket}`)

// ---- files -------------------------------------------------------------------

mkdirSync('.instance', { recursive: true })
writeFileSync('.instance/firestore.rules', firestoreRules)
writeFileSync('.instance/storage.rules', rulesWithHouses(readFileSync('storage.rules', 'utf8'), houses))

const firebaseJson = JSON.parse(readFileSync('firebase.json', 'utf8')) as {
  firestore: { rules: string }
  storage: { rules: string }
}
firebaseJson.firestore.rules = '.instance/firestore.rules'
firebaseJson.storage.rules = '.instance/storage.rules'
writeFileSync('firebase.deploy.json', JSON.stringify(firebaseJson, null, 2))
writeFileSync('.env.production.local', envFile(project, config, houses, localDay))
if (process.env.GITHUB_ENV) writeFileSync(process.env.GITHUB_ENV, `FIREBASE_PROJECT=${project}\n`, { flag: 'a' })
console.log(`Pronto per pubblicare su https://${project}.web.app`)
