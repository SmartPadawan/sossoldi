import { FirebaseError } from 'firebase/app'
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { householdOf } from '../config/allowlist'
import { setHousehold } from '../data/refs'
import { auth, canSignIn } from '../firebase/app'
import { platform } from '../lib/platform'
import { rememberSignedIn } from './signedIn'
import { AuthContext, type AuthState, type SignInError } from './auth-context'

const provider = new GoogleAuthProvider()
provider.setCustomParameters({ prompt: 'select_account' })

// Popup errors that mean "this environment can't do popups": use a redirect.
const REDIRECT_FALLBACK = new Set(['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'])

// The user closed the popup or opened a second one: not an error.
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

/**
 * An app installed on iPhone never learns that Google's window was closed:
 * after a while the button works again, with another way next to it.
 */
const STUCK_AFTER_MS = 6000

function toSignInError(error: unknown): SignInError | null {
  const code = error instanceof FirebaseError ? error.code : ''
  if (SILENT.has(code)) return null
  if (code === 'auth/network-request-failed') return 'network'
  return 'generic'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const [signingIn, setSigningIn] = useState(false)
  const [signInStuck, setSignInStuck] = useState(false)
  const [signInError, setSignInError] = useState<SignInError | null>(null)
  // Kept while the "not allowed" screen is shown: the sign-out that follows
  // must not bounce the user back to the login screen.
  const rejectedEmail = useRef<string | null | undefined>(undefined)

  useEffect(() => {
    if (canSignIn) getRedirectResult(auth).catch((error: unknown) => setSignInError(toSignInError(error)))

    // The house opened in this page: another house's account starts afresh,
    // so nothing cached in memory for the first one survives.
    let openedHousehold: string | null = null

    return onAuthStateChanged(auth, (user) => {
      const household = householdOf(user?.email)
      if (user && user.emailVerified && household) {
        if (openedHousehold && openedHousehold !== household.id) {
          window.location.reload()
          return
        }
        openedHousehold = household.id
        setHousehold(household.id)
        rejectedEmail.current = undefined
        rememberSignedIn(true)
        setState({ status: 'signedIn', user })
        return
      }
      if (user) {
        rejectedEmail.current = user.email
        rememberSignedIn(false)
        setState({ status: 'notAllowed', email: user.email })
        void firebaseSignOut(auth)
        return
      }
      if (rejectedEmail.current !== undefined) {
        setState({ status: 'notAllowed', email: rejectedEmail.current })
        return
      }
      rememberSignedIn(false)
      // Signed out, here or by Google: a page that can sign in again.
      if (!canSignIn) window.location.reload()
      else setState({ status: 'signedOut' })
    })
  }, [])

  const signIn = useCallback(async () => {
    setSignInError(null)
    setSigningIn(true)
    const stuck = platform.ios
      ? setTimeout(() => {
          setSigningIn(false)
          setSignInStuck(true)
        }, STUCK_AFTER_MS)
      : undefined
    try {
      await signInWithPopup(auth, provider)
    } catch (error) {
      if (error instanceof FirebaseError && REDIRECT_FALLBACK.has(error.code)) {
        try {
          await signInWithRedirect(auth, provider)
          return
        } catch (redirectError) {
          setSignInError(toSignInError(redirectError))
        }
      } else {
        setSignInError(toSignInError(error))
      }
    } finally {
      clearTimeout(stuck)
      setSigningIn(false)
    }
  }, [])

  const signInOtherWay = useCallback(async () => {
    setSignInError(null)
    try {
      await signInWithRedirect(auth, provider)
    } catch (error) {
      setSignInError(toSignInError(error))
    }
  }, [])

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth)
  }, [])

  const resetNotAllowed = useCallback(() => {
    rejectedEmail.current = undefined
    setState({ status: 'signedOut' })
  }, [])

  const value = useMemo(
    () => ({ state, signingIn, signInStuck, signInError, signIn, signInOtherWay, signOut, resetNotAllowed }),
    [state, signingIn, signInStuck, signInError, signIn, signInOtherWay, signOut, resetNotAllowed],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
