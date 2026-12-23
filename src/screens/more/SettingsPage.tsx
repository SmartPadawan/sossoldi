import { CaretLeftIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Screen } from '../../components/Screen'
import { copy } from '../../copy/it'
import styles from '../MoreScreen.module.css'

interface SettingsPageProps {
  title: string
  intro?: string
  /** Where "back" goes; Altro by default. */
  back?: { to: string; label: string }
  children: ReactNode
}

/** A page under Altro: back link, title, optional intro. */
export function SettingsPage({ title, intro, back, children }: SettingsPageProps) {
  return (
    <Screen>
      <Link to={back?.to ?? '/altro'} className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {back?.label ?? copy.more.title}
      </Link>
      <h1 className={styles.pageTitle}>{title}</h1>
      {intro && <p className={styles.intro}>{intro}</p>}
      {children}
    </Screen>
  )
}
