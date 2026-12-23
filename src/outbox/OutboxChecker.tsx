import { useEffect } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { checkOutbox } from './store'

/** Looks after the saves left over from last time: at start, back online, back on screen. */
export function OutboxChecker() {
  const { uid } = useCurrentUser()
  useEffect(() => {
    const run = () => void checkOutbox(uid)
    run()
    window.addEventListener('online', run)
    document.addEventListener('visibilitychange', run)
    return () => {
      window.removeEventListener('online', run)
      document.removeEventListener('visibilitychange', run)
    }
  }, [uid])
  return null
}
