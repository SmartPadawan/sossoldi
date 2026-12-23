// Checks (and repairs) the deploy service account key before
// `firebase deploy`, with clear messages: the Firebase CLI only says
// "Failed to authenticate".
// Never prints the key itself: only the account email, the project and
// shape information (lengths, which separators the key contains).
import { createPrivateKey } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { GoogleAuth } from 'google-auth-library'

const fail = (message) => {
  console.log(`::error::${message}`)
  process.exit(1)
}

const path = process.env.GOOGLE_APPLICATION_CREDENTIALS
const raw = readFileSync(path, 'utf8').replace(/^﻿/, '').trim()

let key
try {
  key = JSON.parse(raw)
} catch {
  fail(
    `Il secret FIREBASE_SERVICE_ACCOUNT non è un JSON valido (${raw.length} caratteri, ` +
      `inizia con "${raw.slice(0, 1)}" e finisce con "${raw.slice(-1)}"). ` +
      "Incolla tutto il contenuto del file .json, dalla prima { all'ultima }, senza aggiungere altro (SETUP.md, passo 9.3).",
  )
}

if (key.type !== 'service_account' || typeof key.private_key !== 'string' || !key.client_email) {
  fail(
    'Il secret FIREBASE_SERVICE_ACCOUNT è un JSON ma non è la chiave di un account di servizio ' +
      `(type: ${JSON.stringify(key.type ?? null)}). Crea la chiave come in SETUP.md, passo 9.2 (formato JSON).`,
  )
}

// The project id is the address of the app: on a public repository the logs
// are public, so from here on they show *** in its place.
if (process.env.GITHUB_ACTIONS && key.project_id) console.log(`::add-mask::${key.project_id}`)
console.log(`Account di servizio: ${key.client_email}`)
console.log(`Progetto Firebase: ${key.project_id}`)

// ---- private_key: rebuild a clean PEM ---------------------------------------
// Copy/paste often turns the key's line breaks into spaces, literal "\n",
// double-escaped "\\n" or CRLF. The base64 body survives: re-wrap it.
const original = key.private_key
const shape = [
  `lunghezza ${original.length}`,
  `a capo reali ${(original.match(/\n/g) ?? []).length}`,
  `"\\n" letterali ${(original.match(/\\n/g) ?? []).length}`,
  `\\r ${(original.match(/\r/g) ?? []).length}`,
  `intestazione BEGIN ${/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(original) ? 'sì' : 'no'}`,
].join(', ')
console.log(`Forma della chiave privata: ${shape}`)

const pem = original.match(/-----BEGIN ([A-Z ]*PRIVATE KEY)-----([\s\S]*?)-----END \1-----/)
if (!pem) {
  fail(
    'Nel campo "private_key" manca la chiave in formato "-----BEGIN PRIVATE KEY----- … -----END PRIVATE KEY-----". ' +
      'Il file è stato modificato: crea una nuova chiave (SETUP.md, passo 9.2) e incollala senza aprirla in programmi che la riformattano.',
  )
}
const [, label, bodyRaw] = pem
const body = bodyRaw.replace(/\\+[nr]/g, '').replace(/[^A-Za-z0-9+/=]/g, '')
const lines = body.match(/.{1,64}/g) ?? []
key.private_key = `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----\n`

try {
  createPrivateKey(key.private_key)
} catch (error) {
  fail(
    `La chiave privata non è leggibile anche dopo la ricostruzione (${error.message}; corpo base64 di ${body.length} caratteri, ` +
      'di solito sono circa 1620). Probabilmente è stata troncata durante la copia: crea una nuova chiave (SETUP.md, passo 9.2) ' +
      'e aggiorna il secret (passo 9.3).',
  )
}
if (key.private_key !== original) console.log('Chiave privata riformattata (i ritorni a capo erano stati alterati).')
writeFileSync(path, JSON.stringify(key), { mode: 0o600 })

// ---- ask Google for a token --------------------------------------------------
try {
  const client = await new GoogleAuth({
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  }).getClient()
  const { token } = await client.getAccessToken()
  if (!token) throw new Error('nessun token ricevuto')
  console.log('Chiave valida: accesso a Google Cloud riuscito.')
} catch (error) {
  const detail = String(error?.response?.data?.error_description ?? error?.message ?? error).replace(/\.+$/, '')
  fail(
    `Google ha rifiutato la chiave: ${detail}. ` +
      "Di solito la chiave è stata eliminata o l'account di servizio disattivato: " +
      'crea una nuova chiave (SETUP.md, passo 9.2) e aggiorna il secret (passo 9.3).',
  )
}
