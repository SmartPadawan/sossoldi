import { XIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import styles from './Sheet.module.css'

interface SheetProps {
  title: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
  /** Sticky area at the bottom (main action). */
  footer?: ReactNode
  /** "auto": only as tall as its content (menus); default full height. */
  size?: 'full' | 'auto'
}

const SPRING = { type: 'spring', stiffness: 380, damping: 36, mass: 0.9 } as const
/** A sheet opened by a long press: the finger lifting right after is not a tap on the scrim. */
const SCRIM_GRACE_MS = 400

/** Full-height bottom sheet. Render it inside <AnimatePresence> for the exit animation. */
export function Sheet({ title, closeLabel, onClose, children, footer, size = 'full' }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const closeRef = useRef(onClose)
  const openedAt = useRef(0)
  useFocusTrap(ref)

  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  // Once per opening: callers often pass a new onClose at every render, and
  // running this again would move the focus back and forth (with a text field
  // focused before, the phone keyboard kept opening and closing).
  useEffect(() => {
    openedAt.current = performance.now()
    const previous = document.activeElement as HTMLElement | null
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
  }, [])

  return (
    <>
      <motion.div
        className={styles.scrim}
        onClick={() => {
          if (performance.now() - openedAt.current > SCRIM_GRACE_MS) onClose()
        }}
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
      <motion.div
        ref={ref}
        className={`${styles.sheet} ${size === 'auto' ? styles.auto : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={SPRING}
      >
        <div className={styles.handle} aria-hidden="true" />
        <div className={styles.header}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={closeLabel}>
            <XIcon size={22} aria-hidden="true" />
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </motion.div>
    </>
  )
}
