import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'
import { SHARED_PARAM } from '../sheet/useSharedPhoto'
import { NEW_EXPENSE, useExpenseSheet } from '../sheet/useExpenseSheet'

interface LaunchParams {
  targetURL?: string
}

interface LaunchQueue {
  setConsumer: (consumer: (params: LaunchParams) => void) => void
}

/**
 * With `launch_handler: focus-existing` the app shortcut reuses the open
 * window and delivers its URL here instead of navigating.
 */
export function useLaunchQueue() {
  const sheet = useExpenseSheet()
  const navigate = useNavigate()
  const latest = useRef({ ...sheet, navigate })
  useEffect(() => {
    latest.current = { ...sheet, navigate }
  })

  useEffect(() => {
    const queue = (window as unknown as { launchQueue?: LaunchQueue }).launchQueue
    queue?.setConsumer((params) => {
      if (!params.targetURL) return
      const { pathname, searchParams, search } = new URL(params.targetURL)
      // A shared photo (the SW already kept it): let useSharedPhoto pick it up.
      if (searchParams.has(SHARED_PARAM)) {
        void latest.current.navigate(`/${search}`, { replace: true })
        return
      }
      const wantsNew = pathname === '/nuova' || searchParams.get('spesa') === NEW_EXPENSE
      if (wantsNew && latest.current.current !== NEW_EXPENSE) latest.current.open(NEW_EXPENSE)
    })
  }, [])
}
