import type { ReactNode } from 'react'
import styles from './EmptyState.module.css'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  line: string
  action?: ReactNode
  /** 3 when the empty state sits inside a section that already has an h2. */
  headingLevel?: 2 | 3
}

export function EmptyState({ icon, title, line, action, headingLevel = 2 }: EmptyStateProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  return (
    <section className={styles.empty}>
      <div className={styles.icon} aria-hidden="true">
        {icon}
      </div>
      <Heading className={styles.title}>{title}</Heading>
      <p className={styles.line}>{line}</p>
      {action && <div className={styles.action}>{action}</div>}
    </section>
  )
}
