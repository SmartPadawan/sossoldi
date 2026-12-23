import type { FirebaseOptions } from 'firebase/app'

/**
 * Firebase web config, read from Vite env variables (.env).
 * These values are public by design: access is protected by the security
 * rules, not by hiding the config.
 */
const env = import.meta.env

// Read directly (not via `env`) so Vite inlines it and drops emulator code in production.
export const useEmulators = import.meta.env.VITE_USE_EMULATORS === 'true'

export const firebaseConfig: FirebaseOptions = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  // Must be the Hosting domain (<project-id>.web.app), not firebaseapp.com:
  // sign-in then stays first-party and survives third-party cookie blocking.
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}

/**
 * Photos (receipts, car documents) need Cloud Storage, which asks for a
 * payment card: an installation can do without. Then there is no bucket and
 * the app hides everything about photos (SETUP.md §7).
 */
export const photosEnabled = Boolean(firebaseConfig.storageBucket)

const REQUIRED = ['apiKey', 'authDomain', 'projectId', 'appId'] as const

export const missingConfigKeys: string[] = REQUIRED.filter((key) => !firebaseConfig[key])
