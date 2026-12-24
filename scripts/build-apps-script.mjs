// Bundles apps-script/src into apps-script/dist/Codice.js (one file to paste
// into the Apps Script editor, or to push with clasp) and copies the manifest.
//
//   node scripts/build-apps-script.mjs          write the bundle
//   node scripts/build-apps-script.mjs --check  fail if the committed bundle is stale (CI)
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rolldown } from 'rolldown'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'apps-script', 'dist')
const target = join(dist, 'Codice.js')

// Functions the editor and the triggers can run (see apps-script/src/main.ts).
const ENTRY_POINTS = [
  'dailyJob',
  'monthlyJob',
  'runMonthlyReport',
  'runYearlyReport',
  'recuperaReport',
  'eseguiBackup',
  'installaTrigger',
  'verificaAccesso',
]

const bundle = await rolldown({
  input: join(root, 'apps-script', 'src', 'main.ts'),
  platform: 'neutral',
  logLevel: 'warn',
  transform: { target: 'es2019' },
})
const { output } = await bundle.generate({ format: 'iife', name: 'SoSsoldi' })
await bundle.close()

const header = `// So'ssoldi – automatic reports. GENERATED FILE: do not edit here.
// Source: apps-script/src (npm run build:apps-script). Setup: SETUP.md, "Report su Drive".
`
const footer = `
// ---- Functions for the editor's "Run" menu and the triggers ----
${ENTRY_POINTS.map((name) => `function ${name}() { return SoSsoldi.${name}.apply(null, arguments) }`).join('\n')}
`
// The app's "Copia lo script" fills these in (src/reports/script.ts);
// empty, the script properties of the same names are used.
const settings = `
var PROGETTO_FIREBASE = ''
var ARCHIVIO_FOTO = ''
`
const manifest = join(root, 'apps-script', 'appsscript.json')
const body = `${settings}\n${output[0].code}${footer}`
// The script writes its version in meta/reports: the app knows when the one
// installed is old (Altro > Report su Drive).
const version = createHash('sha256').update(body).update(readFileSync(manifest)).digest('hex').slice(0, 8)
const code = `${header}var VERSIONE_SCRIPT = '${version}'\n${body}`
const versionFile = join(dist, 'versione.json')
const versionJson = `${JSON.stringify({ versione: version })}\n`

if (process.argv.includes('--check')) {
  const current = existsSync(target) ? readFileSync(target, 'utf8') : ''
  const manifestCopy = join(dist, 'appsscript.json')
  const manifestCurrent = existsSync(manifestCopy) ? readFileSync(manifestCopy, 'utf8') : ''
  const versionCurrent = existsSync(versionFile) ? readFileSync(versionFile, 'utf8') : ''
  if (current !== code || versionCurrent !== versionJson || manifestCurrent !== readFileSync(manifest, 'utf8')) {
    console.error('apps-script/dist is out of date: run `npm run build:apps-script` and commit it.')
    process.exit(1)
  }
  console.log('apps-script/dist is up to date.')
} else {
  mkdirSync(dist, { recursive: true })
  writeFileSync(target, code)
  writeFileSync(versionFile, versionJson)
  copyFileSync(manifest, join(dist, 'appsscript.json'))
  console.log(`Wrote ${target} (${Math.round(code.length / 1024)} kB)`)
}
