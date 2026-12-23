import { motion, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { AnimationPlayer } from '../animations/AnimationPlayer'
import type { AnimationEntry } from '../animations/manifest'
import { copy } from '../copy/it'
import styles from './ConfirmOverlay.module.css'

const LINGER_MS = 400
const REDUCED_MS = 900

interface ConfirmOverlayProps {
  animation: AnimationEntry
  line: string
  note?: string
  onDone: () => void
}

/** Animation + quip after saving a new expense. Closes by itself or on tap. */
export function ConfirmOverlay({ animation, line, note, onDone }: ConfirmOverlayProps) {
  const reduced = useReducedMotion()

  useEffect(() => {
    const timer = setTimeout(onDone, reduced ? REDUCED_MS : animation.durationMs + LINGER_MS)
    return () => clearTimeout(timer)
  }, [animation.durationMs, reduced, onDone])

  return createPortal(
    <motion.div
      className={styles.overlay}
      onClick={onDone}
      role="status"
      aria-live="polite"
      aria-label={copy.celebration.label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
    >
      <motion.div
        className={styles.card}
        initial={{ scale: 0.9, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
      >
        <AnimationPlayer animation={animation} />
        <p className={styles.line}>{line}</p>
        {note && <p className={styles.note}>{note}</p>}
      </motion.div>
    </motion.div>,
    document.body,
  )
}
