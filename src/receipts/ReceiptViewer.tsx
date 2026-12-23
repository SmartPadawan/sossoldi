import { XIcon } from '@phosphor-icons/react'
import { animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type PointerEvent, type WheelEvent } from 'react'
import { createPortal } from 'react-dom'
import { copy } from '../copy/it'
import styles from './ReceiptViewer.module.css'

const MIN_SCALE = 1
const MAX_SCALE = 5
const DOUBLE_TAP_SCALE = 2.5
const DOUBLE_TAP_MS = 300

interface ReceiptViewerProps {
  src: string | null
  onClose: () => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** Full-screen receipt with pinch zoom, pan and double tap (mouse wheel on desktop). */
export function ReceiptViewer({ src, onClose }: ReceiptViewerProps) {
  const reduced = useReducedMotion()
  const scale = useMotionValue(1)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const stage = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ dist: number; scale: number; midX: number; midY: number; x: number; y: number } | null>(null)
  const pan = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null)
  const lastTap = useRef(0)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])

  function bounds(s: number) {
    const rect = stage.current?.getBoundingClientRect()
    return { bx: ((s - 1) * (rect?.width ?? 0)) / 2, by: ((s - 1) * (rect?.height ?? 0)) / 2 }
  }

  function setTransform(s: number, nx: number, ny: number, animated = false) {
    const { bx, by } = bounds(s)
    const targets = [
      [scale, s],
      [x, clamp(nx, -bx, bx)],
      [y, clamp(ny, -by, by)],
    ] as const
    for (const [value, target] of targets) {
      if (animated && !reduced) animate(value, target, { type: 'spring', stiffness: 400, damping: 36 })
      else value.set(target)
    }
  }

  function center() {
    const rect = stage.current?.getBoundingClientRect()
    return rect ? { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 } : { cx: 0, cy: 0 }
  }

  function onPointerDown(event: PointerEvent) {
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const list = [...pointers.current.values()]
    if (list.length === 2) {
      const [a, b] = list
      gesture.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        scale: scale.get(),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        x: x.get(),
        y: y.get(),
      }
      pan.current = null
    } else if (list.length === 1) {
      pan.current = { px: event.clientX, py: event.clientY, x: x.get(), y: y.get(), moved: false }
    }
  }

  function onPointerMove(event: PointerEvent) {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const list = [...pointers.current.values()]
    if (list.length === 2 && gesture.current) {
      const [a, b] = list
      const g = gesture.current
      const s = clamp((g.scale * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist, MIN_SCALE, MAX_SCALE)
      const midX = (a.x + b.x) / 2
      const midY = (a.y + b.y) / 2
      const { cx, cy } = center()
      // Keep the point between the fingers under the fingers.
      const ratio = s / g.scale
      setTransform(s, (g.x - (g.midX - cx)) * ratio + (midX - cx), (g.y - (g.midY - cy)) * ratio + (midY - cy))
    } else if (list.length === 1 && pan.current) {
      const dx = event.clientX - pan.current.px
      const dy = event.clientY - pan.current.py
      if (Math.abs(dx) + Math.abs(dy) > 6) pan.current.moved = true
      if (scale.get() > 1) setTransform(scale.get(), pan.current.x + dx, pan.current.y + dy)
    }
  }

  function onPointerUp(event: PointerEvent) {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) gesture.current = null
    const wasTap = pan.current && !pan.current.moved && pointers.current.size === 0
    if (pointers.current.size === 1) {
      const [p] = [...pointers.current.values()]
      pan.current = { px: p.x, py: p.y, x: x.get(), y: y.get(), moved: true }
    } else if (pointers.current.size === 0) {
      pan.current = null
    }
    if (wasTap) {
      const now = Date.now()
      if (now - lastTap.current < DOUBLE_TAP_MS) {
        lastTap.current = 0
        const { cx, cy } = center()
        if (scale.get() > 1.05) setTransform(1, 0, 0, true)
        else {
          const s = DOUBLE_TAP_SCALE
          setTransform(s, (cx - event.clientX) * (s - 1), (cy - event.clientY) * (s - 1), true)
        }
        return
      }
      lastTap.current = now
    }
    if (pointers.current.size === 0 && scale.get() <= 1.02) setTransform(1, 0, 0, true)
  }

  function onWheel(event: WheelEvent) {
    const s = clamp(scale.get() * Math.exp(-event.deltaY * 0.002), MIN_SCALE, MAX_SCALE)
    setTransform(s, s === 1 ? 0 : x.get(), s === 1 ? 0 : y.get())
  }

  return createPortal(
    <motion.div
      className={styles.viewer}
      role="dialog"
      aria-modal="true"
      aria-label={copy.viewer.title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div className={styles.bar}>
        <p className={styles.hint}>{src ? copy.viewer.hint : ''}</p>
        <button type="button" className={styles.close} onClick={onClose} aria-label={copy.viewer.close} autoFocus>
          <XIcon size={24} aria-hidden="true" />
        </button>
      </div>
      <div
        ref={stage}
        className={styles.stage}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        {src ? (
          <motion.img src={src} alt={copy.viewer.title} className={styles.image} style={{ scale, x, y }} draggable={false} />
        ) : (
          <p className={styles.unavailable}>{copy.viewer.unavailable}</p>
        )}
      </div>
    </motion.div>,
    document.body,
  )
}
