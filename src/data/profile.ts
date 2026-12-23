import { updateDoc } from 'firebase/firestore'
import { memberRef } from './refs'

/** Saves the own profile (applied locally at once, synced later). */
export function updateProfile(uid: string, changes: { displayName: string; avatarColor: string }): Promise<void> {
  // The local cache has the change at once; the promise settles on the server.
  return updateDoc(memberRef(uid), {
    displayName: changes.displayName.trim().slice(0, 30),
    avatarColor: changes.avatarColor,
  })
}

/** First time the 1000 € surprise shows up: unlocks the secret subtitle. */
export function markEasterEggFound(uid: string): Promise<void> {
  return updateDoc(memberRef(uid), { easterEggFound: true })
}
