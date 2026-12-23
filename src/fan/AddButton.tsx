import { CalendarStarIcon, PlusIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { safeLocalStorage } from '../budget/budget'
import { CategoryIcon } from '../categories/CategoryIcon'
import { useToast } from '../components/toast-context'
import { copy } from '../copy/it'
import { useData, useLiveExpenses } from '../data/data-context'
import { quickCategories } from '../data/selectors'
import type { Category } from '../data/types'
import { setNewExpenseDraft } from '../sheet/newExpenseDraft'
import { NEW_EXPENSE, useOpenExpense } from '../sheet/useExpenseSheet'
import styles from './AddButton.module.css'
import { arcAngles, hitTest, ringAngles, type Offset } from './geometry'

/** Hold this long on "+" to open the fan (a shorter press is a normal tap). */
const HOLD_MS = 320
/** Moving this far before HOLD_MS also opens it: the finger is already dragging. */
const DRAG_OPENS_PX = 14
/** Rest on a category this long to open its subcategories. */
const DWELL_MS = 450
const CATEGORIES = 5
const MAX_SUBCATEGORIES = 7
const ARC_RADIUS = 124
const RING_RADIUS = 200
const RING_STEP = 21
const HIT_RADIUS = 34
const CENTER_RADIUS = 38
const HINT_KEY = 'sossoldi:fan-hint'

type Target =
  | { kind: 'center' }
  | { kind: 'category'; category: Category; angle: number }
  | { kind: 'sub'; category: Category; sub: Category }
  | { kind: 'event'; eventId: string; name: string }

type Placed = Offset & { key: string; target: Target }

function targetKey(target: Target | null): string {
  if (!target) return ''
  switch (target.kind) {
    case 'center':
      return 'center'
    case 'category':
      return `c:${target.category.id}`
    case 'sub':
      return `s:${target.sub.id}`
    case 'event':
      return `e:${target.eventId}`
  }
}

function at(angle: number, radius: number): Offset {
  const rad = (angle * Math.PI) / 180
  return { x: Math.round(Math.cos(rad) * radius), y: Math.round(-Math.sin(rad) * radius) }
}

/**
 * The "+" of the bottom bar. A tap opens a new expense; holding it opens a
 * half-moon fan of the most used categories (and the latest open event):
 * release on one to start an expense with it, rest on a category to see its
 * subcategories, release in the middle for an empty one, outside to cancel.
 */
export function AddButton() {
  const open = useOpenExpense()
  const { showToast } = useToast()
  const { today, mainCategories, categoryById, subcategoriesOf, events, ready } = useData()
  const { liveExpenses } = useLiveExpenses()
  const [fanOpen, setFanOpen] = useState(false)
  const [center, setCenter] = useState<Offset>({ x: 0, y: 0 })
  const [hovered, setHovered] = useState<Target | null>(null)
  const [ringOf, setRingOf] = useState<{ category: Category; angle: number } | null>(null)
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  const dwell = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hoveredKey = useRef('')

  const categories = ready ? quickCategories(liveExpenses, today, mainCategories, categoryById, CATEGORIES) : []
  const openEvent = events.find((e) => !e.closed)

  // Main arc: the categories, then the event slice on the far left.
  const slices: Target[] = categories.map((category) => ({ kind: 'category', category, angle: 0 }) as Target)
  if (openEvent) slices.push({ kind: 'event', eventId: openEvent.id, name: openEvent.name })
  const angles = arcAngles(slices.length)
  const placed: Placed[] = slices.map((target, i) => {
    const withAngle = target.kind === 'category' ? { ...target, angle: angles[i] } : target
    return { ...at(angles[i], ARC_RADIUS), key: targetKey(target), target: withAngle }
  })
  const ringSubs = ringOf ? subcategoriesOf(ringOf.category.id).slice(0, MAX_SUBCATEGORIES) : []
  const ring: Placed[] = ringOf
    ? ringAngles(ringSubs.length, ringOf.angle, RING_STEP).map((angle, i) => ({
        ...at(angle, RING_RADIUS),
        key: `s:${ringSubs[i].id}`,
        target: { kind: 'sub', category: ringOf.category, sub: ringSubs[i] },
      }))
    : []
  // The first time, say that the "+" hides a fan.
  useEffect(() => {
    if (!ready || safeLocalStorage()?.getItem(HINT_KEY)) return
    const timer = setTimeout(() => {
      try {
        safeLocalStorage()?.setItem(HINT_KEY, '1')
      } catch {
        // Storage blocked: the hint may come back, no harm done.
      }
      showToast(copy.fan.hint, 'info')
    }, 2500)
    return () => clearTimeout(timer)
  }, [ready, showToast])

  function clearTimers() {
    if (press.current) clearTimeout(press.current.timer)
    if (dwell.current) clearTimeout(dwell.current)
    dwell.current = null
  }

  function reset() {
    clearTimers()
    press.current = null
    hoveredKey.current = ''
    setFanOpen(false)
    setHovered(null)
    setRingOf(null)
  }

  useEffect(() => clearTimers, [])

  function openFan() {
    if (press.current) clearTimeout(press.current.timer)
    navigator.vibrate?.(15)
    setFanOpen(true)
  }

  function track(clientX: number, clientY: number) {
    const finger = { x: clientX - center.x, y: clientY - center.y }
    let target: Target | null = null
    if (Math.hypot(finger.x, finger.y) <= CENTER_RADIUS) target = { kind: 'center' }
    else target = hitTest(finger, [...ring, ...placed], HIT_RADIUS)?.target ?? null
    const key = targetKey(target)
    if (key === hoveredKey.current) return
    hoveredKey.current = key
    setHovered(target)
    if (target && target.kind !== 'center') navigator.vibrate?.(8)
    // Resting on a category with subcategories opens its ring; another category or the middle closes it.
    if (target?.kind === 'category' || target?.kind === 'center' || target?.kind === 'event') {
      if (dwell.current) clearTimeout(dwell.current)
      dwell.current = null
      if (ringOf && (target.kind !== 'category' || target.category.id !== ringOf.category.id)) setRingOf(null)
      if (target.kind === 'category' && subcategoriesOf(target.category.id).length > 0) {
        const { category, angle } = target
        dwell.current = setTimeout(() => {
          navigator.vibrate?.(12)
          setRingOf({ category, angle })
        }, DWELL_MS)
      }
    }
  }

  function release(target: Target | null) {
    reset()
    if (!target) return
    switch (target.kind) {
      case 'center':
        break
      case 'category':
        setNewExpenseDraft({ categoryId: target.category.id })
        break
      case 'sub':
        setNewExpenseDraft({ categoryId: target.category.id, subcategoryId: target.sub.id })
        break
      case 'event':
        setNewExpenseDraft({ eventId: target.eventId })
        break
    }
    open(NEW_EXPENSE)
  }

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      const rect = event.currentTarget.getBoundingClientRect()
      setCenter({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
      press.current = { x: event.clientX, y: event.clientY, timer: setTimeout(openFan, HOLD_MS) }
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
      if (fanOpen) {
        track(event.clientX, event.clientY)
      } else if (press.current) {
        const moved = Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y)
        if (moved > DRAG_OPENS_PX) openFan()
      }
    },
    onPointerUp: () => {
      if (fanOpen) release(hovered)
      else if (press.current) {
        // A plain tap.
        reset()
        open(NEW_EXPENSE)
      }
    },
    onPointerCancel: reset,
    // Android's own long-press menu must not show up.
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  }

  const hoveredLabel =
    hovered?.kind === 'center'
      ? copy.fan.empty
      : hovered?.kind === 'category'
        ? hovered.category.name
        : hovered?.kind === 'sub'
          ? `${hovered.category.name} › ${hovered.sub.name}`
          : hovered?.kind === 'event'
            ? hovered.name
            : copy.fan.pick

  const onKey = targetKey(hovered)
  const style = (o: Offset, index: number) =>
    ({ left: center.x + o.x, top: center.y + o.y, '--i': index }) as CSSProperties

  return (
    <>
      <button
        type="button"
        className={styles.add}
        aria-label={copy.nav.add}
        {...handlers}
        // Keyboard and screen readers: a plain tap (pointer taps are handled on pointer up).
        onClick={(event) => {
          if (event.detail === 0) open(NEW_EXPENSE)
        }}
      >
        <PlusIcon size={28} weight="bold" aria-hidden="true" />
      </button>
      {fanOpen &&
        createPortal(
          <div className={styles.fan} aria-hidden="true">
            <div className={styles.scrim} />
            <p
              className={styles.label}
              // Anchored by its bottom edge: a long name grows upwards, away from the icons.
              style={{ bottom: window.innerHeight - (center.y - RING_RADIUS - 40) }}
            >
              {hoveredLabel}
            </p>
            <span
              className={`${styles.hub} ${onKey === 'center' ? styles.on : ''}`}
              style={{ left: center.x, top: center.y }}
            >
              <PlusIcon size={30} weight="bold" />
            </span>
            {placed.map((item, i) => (
              <span
                key={item.key}
                className={`${styles.slice} ${item.target.kind === 'event' ? styles.eventSlice : ''} ${
                  onKey === item.key || (ringOf && item.key === `c:${ringOf.category.id}`) ? styles.on : ''
                }`}
                style={style(item, i)}
              >
                {item.target.kind === 'category' ? (
                  <CategoryIcon icon={item.target.category.icon} color={item.target.category.color} size={48} />
                ) : (
                  <CalendarStarIcon size={28} weight="duotone" />
                )}
              </span>
            ))}
            {ring.map((item, i) => (
              <span
                key={item.key}
                className={`${styles.slice} ${styles.sub} ${onKey === item.key ? styles.on : ''}`}
                style={style(item, i)}
              >
                {item.target.kind === 'sub' && (
                  <CategoryIcon icon={item.target.sub.icon} color={item.target.category.color} size={40} />
                )}
              </span>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}
