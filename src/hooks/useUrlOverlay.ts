import { useCallback, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

interface OverlayState {
  overlay?: boolean
}

/**
 * An overlay (sheet, dialog) stored in a URL search param on top of the
 * current screen, so Android's back gesture closes it. `open` and `close` never
 * change: whoever gets them passed doesn't redraw when the URL does.
 */
export function useUrlOverlay(param: string) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const current = params.get(param)
  const latest = useRef(location)
  useLayoutEffect(() => {
    latest.current = location
  }, [location])

  const open = useCallback(
    (value: string) => {
      const location = latest.current
      const next = new URLSearchParams(location.search)
      next.set(param, value)
      void navigate(
        { pathname: location.pathname, search: `?${next.toString()}` },
        { state: { overlay: true } satisfies OverlayState },
      )
    },
    [navigate, param],
  )

  const close = useCallback(() => {
    const location = latest.current
    if ((location.state as OverlayState | null)?.overlay) {
      void navigate(-1)
      return
    }
    // Opened from a link or the app shortcut: nothing to go back to.
    const next = new URLSearchParams(location.search)
    next.delete(param)
    const search = next.toString()
    void navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true })
  }, [navigate, param])

  return { current, open, close }
}
