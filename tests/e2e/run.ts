// npm run test:e2e: builds the app for the emulators with the test houses,
// starts the emulators with matching rules and runs Playwright on it.
// Extra arguments go to Playwright (npm run test:e2e -- -g "scontrino").
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { housesForApp, rulesWithHouses } from '../../scripts/instance.ts'
import { E2E_HOUSES } from './houses.ts'

function run(command: string, args: string[], env: Record<string, string> = {}) {
  const { status } = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } })
  if (status !== 0) process.exit(status ?? 1)
}

const rules = (file: string) => rulesWithHouses(readFileSync(file, 'utf8'), E2E_HOUSES)

/**
 * A house with the document meta/e2eRefuse has its writes refused, to test
 * what happens when the server says no.
 */
const REFUSABLE = ['expenses/{expenseId}', 'categories/{categoryId}', 'events/{eventId}']

function refusable(source: string): string {
  const asked = 'exists(/databases/$(database)/documents/households/$(householdId)/meta/e2eRefuse)'
  return REFUSABLE.reduce((text, path) => {
    const start = text.indexOf(`match /${path} {`)
    const end = text.indexOf('\n      match /', start)
    if (start < 0 || end < 0) throw new Error(`match /${path} not found in firestore.rules`)
    const block = text.slice(start, end).replace(/allow (create|update): if /g, `allow $1: if !${asked} && `)
    return text.slice(0, start) + block + text.slice(end)
  }, source)
}

mkdirSync('.e2e', { recursive: true })
writeFileSync('.e2e/firestore.rules', refusable(rules('firestore.rules')))
writeFileSync('.e2e/storage.rules', rules('storage.rules'))
const config = JSON.parse(readFileSync('firebase.json', 'utf8')) as {
  firestore: { rules: string }
  storage: { rules: string }
  emulators: { ui?: unknown }
}
config.firestore.rules = '.e2e/firestore.rules'
config.storage.rules = '.e2e/storage.rules'
config.emulators.ui = { enabled: false }
writeFileSync('firebase.e2e.json', JSON.stringify(config, null, 2))

run('npx', ['vite', 'build', '--mode', 'emulator', '--outDir', '.e2e/dist', '--emptyOutDir', '--logLevel', 'warn'], {
  VITE_HOUSES: housesForApp(E2E_HOUSES),
})
const args = process.argv.slice(2).map((a) => `'${a.replaceAll("'", `'\\''`)}'`)
run('npx', [
  'firebase',
  'emulators:exec',
  '--config',
  'firebase.e2e.json',
  '--only',
  'auth,firestore,storage',
  '--project',
  'demo-sossoldi',
  `npx playwright test ${args.join(' ')}`,
])
