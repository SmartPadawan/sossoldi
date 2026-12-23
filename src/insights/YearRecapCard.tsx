import { CaretRightIcon, XIcon } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { safeLocalStorage } from '../budget/budget'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { useAllExpenses } from '../history/useAllExpenses'
import { usePick } from '../hooks/usePick'
import { formatCents } from '../lib/money'
import styles from './MonthRecapCard.module.css'
import { yearComparison } from './yearComparison'
import { yearRecap } from './yearRecap'

const DISMISSED_PREFIX = 'sossoldi:year-closed:'

/** Home, all January: how the year just ended went, and the way to its page. Closed once, it stays closed. */
export function YearRecapCard() {
  const { today, liveFrom, outOfTotals } = useData()
  const year = Number(today.slice(0, 4)) - 1
  const dismissKey = `${DISMISSED_PREFIX}${year}`
  const [dismissed, setDismissed] = useState(() => safeLocalStorage()?.getItem(dismissKey) === '1')
  const due = today.slice(5, 7) === '01' && !dismissed
  const { expenses, status } = useAllExpenses(due ? `${year - 1}-01-01` : liveFrom)
  const line = usePick(copy.yearRecap.lines)

  const recap = useMemo(
    () => (due ? yearRecap(expenses, year, today, outOfTotals) : null),
    [due, expenses, year, today, outOfTotals],
  )
  if (!due || status !== 'ready' || !recap) return null

  function dismiss() {
    try {
      safeLocalStorage()?.setItem(dismissKey, '1')
    } catch {
      // Storage blocked: closed until the app restarts.
    }
    setDismissed(true)
  }

  return (
    <section className={styles.card} aria-labelledby="home-year">
      <div className={styles.header}>
        <h2 id="home-year" className={styles.title}>
          {fill(copy.yearRecap.title, { anno: year })}
        </h2>
        <button type="button" className={styles.close} onClick={dismiss} aria-label={copy.yearRecap.close}>
          <XIcon size={20} aria-hidden="true" />
        </button>
      </div>
      <p className={styles.line}>{fill(line, { anno: year })}</p>
      <p className={`${styles.total} amount`}>{formatCents(recap.totalCents)}</p>
      <p className={styles.muted}>{yearComparison(recap)}</p>
      <Link to={`/analisi/anno/${year}`} className={styles.open}>
        {copy.yearRecap.open}
        <CaretRightIcon size={18} weight="bold" aria-hidden="true" />
      </Link>
    </section>
  )
}
