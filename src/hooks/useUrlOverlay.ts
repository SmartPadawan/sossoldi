import { useCallback } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

interface OverlayState {
  overlay?: boolean
}

/**
 * An overlay (sheet, dialog) stored in a URL search param on top of the
 * current screen, so Android's back gesture closes it.
 */
export function useUrlOverlay(param: string) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const current = params.get(param)

  const open = useCallback(
    (value: string) => {
      const next = new URLSearchParams(location.search)
      next.set(param, value)
      void navigate(
        { pathname: location.pathname, search: `?${next.toString()}` },
        { state: { overlay: true } satisfies OverlayState },
      )
    },
    [navigate, param, location.pathname, location.search],
  )

  const close = useCallback(() => {
    if ((location.state as OverlayState | null)?.overlay) {
      void navigate(-1)
      return
    }
    // Opened from a link or the app shortcut: nothing to go back to.
    const next = new URLSearchParams(location.search)
    next.delete(param)
    const search = next.toString()
    void navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true })
  }, [navigate, param, location.pathname, location.search, location.state])

  return { current, open, close }
}
