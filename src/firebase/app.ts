import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithCredential,
} from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import { connectStorageEmulator, getStorage } from 'firebase/storage'
import { wasSignedIn } from '../auth/signedIn'
import { firebaseConfig, useEmulators } from './config'

export const app = initializeApp(firebaseConfig)

/** Whether this page can sign somebody in: not when it expects to find them already in (see signedIn.ts). */
export const canSignIn = !wasSignedIn()

// Auth session persisted in IndexedDB: the app opens signed-in even offline.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: canSignIn ? browserPopupRedirectResolver : undefined,
})

// Offline-first Firestore: every write is queued locally and synced later.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

// Receipt photos. Uploads go through our own offline queue (receipts/queue):
// give up quickly on a bad connection and retry later instead of hanging.
export const storage = getStorage(app)
storage.maxUploadRetryTime = 60_000
storage.maxOperationRetryTime = 30_000

if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectStorageEmulator(storage, '127.0.0.1', 9199)

  // Emulator-only helper for automated browser tests, where the Google popup
  // can't be driven: the Auth emulator accepts unsigned fake Google tokens.
  // Stripped from production builds (useEmulators is a build-time constant).
  Object.assign(window, {
    __emulatorSignIn: (email: string, name: string) =>
      signInWithCredential(
        auth,
        GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name })),
      ),
  })
}
