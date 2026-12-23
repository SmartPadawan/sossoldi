import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '../components/Button'
import { copy } from '../copy/it'
import styles from './EasterEggModal.module.css'

const CONFETTI = 28
const GOLDS = ['#E9D985', '#D8C467', '#C9B24F', '#F4E7A1', '#FFFFFF']

function makeConfetti() {
  return Array.from({ length: CONFETTI }, (_, i) => ({
    left: `${(i / CONFETTI) * 100 + (Math.random() * 6 - 3)}%`,
    delay: `${Math.random() * 0.6}s`,
    duration: `${1.6 + Math.random() * 1.2}s`,
    rotate: `${Math.round(Math.random() * 720 - 360)}deg`,
    color: GOLDS[i % GOLDS.length],
    round: i % 3 === 0,
  }))
}

/** 1000,00 € exactly. Not mentioned anywhere else in the app. */
export function EasterEggModal({ onClose }: { onClose: () => void }) {
  const reduced = useReducedMotion()
  const titleId = useId()
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    button.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // Random confetti, drawn once per opening.
  const [confetti] = useState(makeConfetti)

  return createPortal(
    <motion.div
      className={styles.scrim}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      {!reduced && (
        <div className={styles.confetti} aria-hidden="true">
          {confetti.map((c, i) => (
            <span
              key={i}
              className={c.round ? styles.dot : styles.strip}
              style={
                {
                  left: c.left,
                  background: c.color,
                  animationDelay: c.delay,
                  animationDuration: c.duration,
                  '--spin': c.rotate,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      <motion.div
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={reduced ? { opacity: 0 } : { scale: 0.4, rotate: -8, opacity: 0 }}
        animate={
          reduced
            ? { opacity: 1 }
            : { scale: [0.4, 1.08, 0.97, 1], rotate: [-8, 4, -3, 2, -1, 0], opacity: 1 }
        }
        exit={{ scale: 0.9, opacity: 0 }}
        transition={reduced ? { duration: 0.2 } : { duration: 0.9, ease: 'easeOut' }}
      >
        <img src="/brand/logo.svg" alt={copy.app.name} width={240} height={72} className={styles.logo} />
        <p id={titleId} className={styles.text}>
          {copy.easterEgg.text}
        </p>
        <Button ref={button} variant="accent" block onClick={onClose}>
          {copy.easterEgg.button}
        </Button>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
