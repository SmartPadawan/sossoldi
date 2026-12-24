import { createContext, useContext } from 'react'
import type { User } from 'firebase/auth'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'notAllowed'; email: string | null }
  | { status: 'signedIn'; user: User }

export type SignInError = 'network' | 'generic'

export interface AuthContextValue {
  state: AuthState
  signingIn: boolean
  signInError: SignInError | null
  /** Waiting for Google for a while, on iPhone: the window may be gone without a word. */
  signInStuck: boolean
  signIn: () => Promise<void>
  /** Leaves the page for Google's, and comes back. */
  signInOtherWay: () => Promise<void>
  signOut: () => Promise<void>
  /** Leaves the "not allowed" screen to try another account. */
  resetNotAllowed: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/** Only for screens rendered after sign-in. */
export function useCurrentUser(): User {
  const { state } = useAuth()
  if (state.status !== 'signedIn') throw new Error('useCurrentUser needs a signed-in user')
  return state.user
}
