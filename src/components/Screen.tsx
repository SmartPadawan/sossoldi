import { useEffect, useRef, type ReactNode } from 'react'
import styles from './Screen.module.css'

interface ScreenProps {
  title?: string
  children: ReactNode
}

export function Screen({ title, children }: ScreenProps) {
  const ref = useRef<HTMLElement>(null)

  // A new screen takes the focus, so screen readers start reading it from the
  // top (not from the tab that was tapped). Not while a sheet or dialog is open.
  useEffect(() => {
    if (!document.querySelector('[aria-modal="true"]')) ref.current?.focus({ preventScroll: true })
  }, [])

  return (
    <main ref={ref} className={styles.screen} tabIndex={-1}>
      {title && <h1 className={styles.title}>{title}</h1>}
      {children}
    </main>
  )
}
