import { CaretLeftIcon, ShieldCheckIcon } from '@phosphor-icons/react'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { RowsSkeleton } from '../components/Skeleton'
import { copy, fill } from '../copy/it'
import { photosEnabled } from '../firebase/config'
import { useData } from '../data/data-context'
import type { Expense } from '../data/types'
import { useExpensesWith } from '../data/useExpensesWith'
import { ExpenseRow } from '../expenses/ExpenseRow'
import { groupWarranties, isExpiringSoon } from '../expenses/warranties'
import { formatShortDate } from '../lib/dates'
import styles from './WarrantiesScreen.module.css'

function WarrantyItem({ expense, today }: { expense: Expense; today: string }) {
  const until = expense.warrantyUntil ?? today
  const expired = until < today
  const soon = !expired && isExpiringSoon(expense, today)
  return (
    <li className={styles.item}>
      <p className={`${styles.until} ${soon ? styles.soon : ''}`}>
        {fill(expired ? copy.warranties.expiredOn : copy.warranties.until, { data: formatShortDate(until) })}
        {soon && ` · ${copy.warranties.soon}`}
      </p>
      <ExpenseRow expense={expense} />
    </li>
  )
}

/** Altro › Garanzie: purchases still under warranty, with their receipt. */
export function WarrantiesScreen() {
  const { today } = useData()
  const { loaded, failed, expenses } = useExpensesWith('warrantyUntil')
  const { active, expired } = useMemo(() => groupWarranties(expenses, today), [expenses, today])

  return (
    <Screen>
      <Link to="/altro" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.warranties.back}
      </Link>
      <h1 className={styles.title}>{copy.warranties.title}</h1>
      <p className={styles.intro}>{photosEnabled ? copy.warranties.intro : copy.warranties.introNoPhotos}</p>

      {!loaded && !failed ? (
        <RowsSkeleton rows={3} />
      ) : active.length === 0 && expired.length === 0 ? (
        <EmptyState
          icon={<ShieldCheckIcon size={48} weight="duotone" />}
          title={copy.warranties.emptyTitle}
          line={copy.warranties.emptyLine}
        />
      ) : (
        <>
          {active.length > 0 && (
            <section aria-labelledby="warranties-active">
              <h2 id="warranties-active" className={styles.sectionTitle}>
                {copy.warranties.active}
              </h2>
              <ul className={styles.list}>
                {active.map((expense) => (
                  <WarrantyItem key={expense.id} expense={expense} today={today} />
                ))}
              </ul>
            </section>
          )}
          {expired.length > 0 && (
            <section aria-labelledby="warranties-expired">
              <h2 id="warranties-expired" className={styles.sectionTitle}>
                {copy.warranties.expired}
              </h2>
              <ul className={styles.list}>
                {expired.map((expense) => (
                  <WarrantyItem key={expense.id} expense={expense} today={today} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {failed && <p className={styles.intro}>{copy.warranties.loadFailed}</p>}
    </Screen>
  )
}
