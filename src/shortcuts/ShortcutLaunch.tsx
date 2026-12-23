import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ScreenSkeleton } from '../components/Skeleton'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { NEW_EXPENSE, SHEET_PARAM } from '../sheet/useExpenseSheet'
import { useApplyShortcut } from './useApplyShortcut'

/**
 * /scorciatoia/1, /2, /3: the entries of the app icon's long-press menu
 * (manifest). The manifest is the same for everyone and Android reads it
 * rarely, so the entries go by position: the n-th shortcut of the list now.
 * With an amount the expense is saved as soon as the app opens (also
 * offline), on Home; without, the filled-in sheet opens.
 */
export function ShortcutLaunch() {
  const { n } = useParams()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { ready, shortcuts, shortcutsLoaded } = useData()
  const applyShortcut = useApplyShortcut()
  const done = useRef(false)

  useEffect(() => {
    if (done.current || !ready || !shortcutsLoaded) return
    done.current = true
    const shortcut = shortcuts[Number(n) - 1]
    if (!shortcut) {
      void navigate('/', { replace: true })
      showToast(fill(copy.shortcuts.missing, { n: n ?? '' }), 'info')
      return
    }
    let formOpened = false
    applyShortcut(shortcut, () => {
      formOpened = true
      void navigate(`/?${SHEET_PARAM}=${NEW_EXPENSE}`, { replace: true })
    })
    if (!formOpened) void navigate('/', { replace: true })
  }, [ready, shortcutsLoaded, shortcuts, n, navigate, showToast, applyShortcut])

  return <ScreenSkeleton />
}
