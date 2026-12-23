import { useRef } from 'react'
import { CategoryIcon } from '../categories/CategoryIcon'
import { copy } from '../copy/it'
import { useData } from '../data/data-context'
import type { Shortcut } from '../data/types'
import { formatCents } from '../lib/money'
import { HOME_SHORTCUTS, shortcutIcon, shortcutTarget } from './apply'
import styles from './ShortcutButtons.module.css'
import { useApplyShortcut } from './useApplyShortcut'

/** A second tap this soon is a double tap, not a second coffee. */
const DOUBLE_TAP_MS = 800

/** Home: the first shortcuts (Altro › Scorciatoie) as buttons; one tap saves the expense. */
export function ShortcutButtons() {
  const { shortcuts, categoryById, ready } = useData()
  const applyShortcut = useApplyShortcut()
  const last = useRef({ id: '', at: 0 })
  const shown = ready ? shortcuts.slice(0, HOME_SHORTCUTS) : []
  if (shown.length === 0) return null

  function use(shortcut: Shortcut, at: number) {
    const repeated = last.current.id === shortcut.id && at - last.current.at < DOUBLE_TAP_MS
    last.current = { id: shortcut.id, at }
    if (!repeated) applyShortcut(shortcut)
  }

  return (
    <section aria-labelledby="home-shortcuts">
      <h2 id="home-shortcuts" className="visually-hidden">
        {copy.shortcuts.title}
      </h2>
      <ul className={styles.grid}>
        {shown.map((shortcut) => {
          const target = shortcutTarget(shortcut, categoryById)
          return (
            <li key={shortcut.id} className={styles.item}>
              <button type="button" className={styles.button} onClick={(event) => use(shortcut, event.timeStamp)}>
                <CategoryIcon icon={shortcutIcon(shortcut, target)} color={target?.main.color} size={36} />
                <span className={styles.name}>{shortcut.title}</span>
                <span className={styles.amount}>
                  {shortcut.amountCents === null ? copy.shortcuts.toType : formatCents(shortcut.amountCents)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
