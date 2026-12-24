import { safeLocalStorage } from '../budget/budget'

/**
 * Whether somebody was signed in on this phone the last time. On phones
 * Firebase loads Google's sign-in code before saying who is there, at every
 * opening: with this known, it is left out for those already in.
 */
const KEY = 'sossoldi:signed-in'

export function wasSignedIn(): boolean {
  return safeLocalStorage()?.getItem(KEY) === '1'
}

export function rememberSignedIn(signedIn: boolean): void {
  try {
    if (signedIn) safeLocalStorage()?.setItem(KEY, '1')
    else safeLocalStorage()?.removeItem(KEY)
  } catch {
    // Storage blocked: the slower way every time.
  }
}
