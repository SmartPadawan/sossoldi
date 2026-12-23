import { XIcon } from '@phosphor-icons/react'
import { getDocs, query, where } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { CategoryIcon } from '../categories/CategoryIcon'
import { copy, fill } from '../copy/it'
import { toExpense } from '../data/convert'
import { useData } from '../data/data-context'
import { inTotals } from '../data/selectors'
import { expensesCol } from '../data/refs'
import type { Expense } from '../data/types'
import { usePick } from '../hooks/usePick'
import { formatMonth } from '../lib/dates'
import { formatCents } from '../lib/money'
import { safeLocalStorage } from '../budget/budget'
import { GENERALI_ID } from '../data/seed'
import { monthRecap, recapDue, recapMonths } from './monthRecap'
import styles from './MonthRecapCard.module.css'

const DISMISSED_PREFIX = 'sossoldi:recap-closed:'

function monthName(ymd: string): string {
  return formatMonth(ymd).split(' ')[0]
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function percent(share: number): string {
  return `${Math.round(share * 100)}%`
}

/**
 * Home, first days of the month: how last month went, with a word on the
 * category that weighed most. Closed once, it stays closed until next month.
 */
export function MonthRecapCard() {
  const { today, liveExpenses, liveFrom, expensesLoaded, categoryById, outOfTotals } = useData()
  const { month, before } = recapMonths(today)
  const dismissKey = DISMISSED_PREFIX + month
  const [dismissed, setDismissed] = useState(() => safeLocalStorage()?.getItem(dismissKey) === '1')
  const due = recapDue(today) && !dismissed
  // The month before last can start before the live window: read that bit once.
  const [older, setOlder] = useState<Expense[] | null>(null)
  const needsOlder = due && before < liveFrom
  const line = usePick(copy.recap.lines)
  const comment = usePick(copy.recap.topComment)

  useEffect(() => {
    if (!needsOlder) return
    let active = true
    getDocs(query(expensesCol(), where('date', '>=', before), where('date', '<', liveFrom)))
      .then((snap) => active && setOlder(snap.docs.map(toExpense).filter((e): e is Expense => e !== null)))
      .catch(() => active && setOlder([]))
    return () => {
      active = false
    }
  }, [needsOlder, before, liveFrom])

  const recap = useMemo(
    () => (due ? monthRecap(inTotals([...liveExpenses, ...(older ?? [])], outOfTotals), today) : null),
    [due, liveExpenses, older, today, outOfTotals],
  )

  if (!due || !expensesLoaded || !recap || (needsOlder && older === null)) return null

  const name = monthName(recap.month)
  const top = recap.top[0]
  const topCategory = categoryById.get(top.categoryId) ?? categoryById.get(GENERALI_ID)
  let comparison = fill(copy.recap.noComparison, { mese: monthName(before) })
  if (recap.previousCents !== null) {
    const change = Math.round(((recap.totalCents - recap.previousCents) / recap.previousCents) * 100)
    const template = change === 0 ? copy.recap.same : change > 0 ? copy.recap.up : copy.recap.down
    comparison = fill(template, {
      pct: Math.abs(change),
      mese: monthName(before),
      importo: formatCents(recap.previousCents),
    })
  }

  function dismiss() {
    try {
      safeLocalStorage()?.setItem(dismissKey, '1')
    } catch {
      // Storage blocked: closed until the app restarts.
    }
    setDismissed(true)
  }

  return (
    <section className={styles.card} aria-labelledby="home-recap">
      <div className={styles.header}>
        <h2 id="home-recap" className={styles.title}>
          {fill(copy.recap.title, { mese: name })}
        </h2>
        <button type="button" className={styles.close} onClick={dismiss} aria-label={copy.recap.close}>
          <XIcon size={20} aria-hidden="true" />
        </button>
      </div>
      <p className={styles.line}>{capitalize(fill(line, { mese: name }))}</p>
      <p className={`${styles.total} amount`}>{formatCents(recap.totalCents)}</p>
      <p className={styles.muted}>{comparison}</p>
      <ul className={styles.top} aria-label={copy.recap.topLabel}>
        {recap.top.map(({ categoryId, cents, share }) => {
          // Unknown (deleted) categories count as "Generali", like everywhere else.
          const category = categoryById.get(categoryId) ?? categoryById.get(GENERALI_ID)
          return (
            <li key={categoryId} className={styles.row}>
              <CategoryIcon icon={category?.icon} color={category?.color} size={28} />
              <span className={styles.name}>{category?.name}</span>
              <span className={styles.share}>{percent(share)}</span>
              <span className={`${styles.cents} amount`}>{formatCents(cents)}</span>
            </li>
          )
        })}
      </ul>
      {topCategory && (
        <p className={styles.comment}>
          {fill(comment, { categoria: topCategory.name, quota: percent(top.share) })}
        </p>
      )}
    </section>
  )
}
