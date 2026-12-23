import { emailFingerprint } from './fingerprint.ts'

/**
 * The houses and the Google accounts allowed into each one.
 *
 * Nothing is written here: the list is the repository secret
 * EMAIL_AUTORIZZATE (SETUP.md §12). When publishing, scripts/prepare-deploy.ts
 * puts it into the security rules, which are the real protection, and gives
 * the app only the fingerprints of the emails (VITE_HOUSES), to know which
 * house to open or to show "Questa casa non è la tua". Development and tests
 * use the invented houses of .env.
 */
export interface House {
  /** Firestore / Storage path segment: households/{id}. */
  id: string
  /** Fingerprints of the emails allowed in (see fingerprint.ts), in the order given. */
  accounts: readonly string[]
}

/** Reads VITE_HOUSES: "casa:print,print;amici:print". */
export function readHouses(value: string | undefined): House[] {
  return (value ?? '')
    .split(';')
    .filter(Boolean)
    .map((entry) => {
      const [id, accounts = ''] = entry.split(':')
      return { id, accounts: accounts.split(',').filter(Boolean) }
    })
}

/** The first one is the owner's: the reports of the others are shared from its Drive. */
export const HOUSES: readonly House[] = readHouses(import.meta.env.VITE_HOUSES)

/** The house this account belongs to, or null when it is not allowed in. */
export function householdOf(email: string | null | undefined, houses = HOUSES): House | null {
  if (!email) return null
  const print = emailFingerprint(email)
  return houses.find((h) => h.accounts.includes(print)) ?? null
}

/** Position of the account in its house (0 when unknown): picks the avatar color. */
export function memberIndex(email: string | null | undefined, houses = HOUSES): number {
  if (!email) return 0
  return Math.max(0, householdOf(email, houses)?.accounts.indexOf(emailFingerprint(email)) ?? 0)
}
