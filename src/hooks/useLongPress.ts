import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

/** How long to hold before the menu opens (close to Android's own). */
const HOLD_MS = 450
/** A finger that moves more than this is scrolling, not holding. */
const MOVE_TOLERANCE_PX = 10

/**
 * Long press on an element that also has a normal tap. Returns handlers to
 * spread on it: a tap still fires onClick, a hold fires onLongPress instead
 * (and swallows the click that follows). The context-menu event (right click,
 * the keyboard Menu key, some screen readers) opens it too.
 */
export function useLongPress(onLongPress: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const target = useRef<HTMLElement | null>(null)

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    start.current = null
  }, [])

  useEffect(() => cancel, [cancel])

  const fire = useCallback(() => {
    cancel()
    fired.current = true
    // A hold does not move the focus: with the search field focused, the menu
    // would hand the focus (and the keyboard) back to it when it closes.
    target.current?.focus({ preventScroll: true })
    navigator.vibrate?.(15)
    onLongPress()
  }, [cancel, onLongPress])

  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      fired.current = false
      target.current = event.currentTarget as HTMLElement
      start.current = { x: event.clientX, y: event.clientY }
      timer.current = setTimeout(fire, HOLD_MS)
    },
    onPointerMove: (event: PointerEvent) => {
      if (!start.current) return
      const moved = Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y)
      if (moved > MOVE_TOLERANCE_PX) cancel()
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault()
      target.current = event.currentTarget as HTMLElement
      if (!fired.current) fire()
    },
    /** Wrap the element's onClick: skipped right after a long press. */
    guardClick: (onClick: () => void) => () => {
      if (fired.current) {
        fired.current = false
        return
      }
      onClick()
    },
  }
}
