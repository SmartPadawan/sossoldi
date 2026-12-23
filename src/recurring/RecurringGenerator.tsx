import { useEffect, useRef } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { useToast } from '../components/toast-context'
import { useData } from '../data/data-context'
import { useOnline } from '../hooks/useOnline'
import { generateDueOccurrences } from './generate'
import { generationMessage } from './selectors'

/** Creates the due occurrences once a day per session, as soon as we are online. */
export function RecurringGenerator() {
  const user = useCurrentUser()
  const online = useOnline()
  const { today, ready } = useData()
  const { showToast } = useToast()
  const lastRun = useRef<string | null>(null)

  useEffect(() => {
    if (!online || !ready || lastRun.current === today) return
    lastRun.current = today
    generateDueOccurrences(user.uid, today)
      .then((result) => {
        const message = generationMessage(result)
        if (message) showToast(message, 'info')
      })
      .catch((error: unknown) => {
        // Try again at the next chance (back online, new day).
        lastRun.current = null
        console.warn('Recurring generation failed', error)
      })
  }, [online, ready, today, user.uid, showToast])

  return null
}
