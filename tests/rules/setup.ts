import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'

export const PROJECT_ID = 'demo-sossoldi'

export const ANNA = { uid: 'uid-anna', email: 'anna@example.com' }
export const MARCO = { uid: 'uid-marco', email: 'marco@example.com' }
/** The second house (households/amici): one account shared by two people. */
export const MINA = { uid: 'uid-mina', email: 'mina@example.com' }
export const STRANGER = { uid: 'uid-stranger', email: 'intruso@example.com' }

function hostPort(envVar: string, fallback: string): { host: string; port: number } {
  const [host, port] = (process.env[envVar] ?? fallback).split(':')
  return { host, port: Number(port) }
}

export async function createEnv(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(resolve('firestore.rules'), 'utf8'),
      ...hostPort('FIRESTORE_EMULATOR_HOST', '127.0.0.1:8080'),
    },
    storage: {
      rules: readFileSync(resolve('storage.rules'), 'utf8'),
      ...hostPort('FIREBASE_STORAGE_EMULATOR_HOST', '127.0.0.1:9199'),
    },
  })
}

export function member(env: RulesTestEnvironment, who: { uid: string; email: string }) {
  return env.authenticatedContext(who.uid, { email: who.email, email_verified: true })
}

export function unverified(env: RulesTestEnvironment, who: { uid: string; email: string }) {
  return env.authenticatedContext(who.uid, { email: who.email, email_verified: false })
}
