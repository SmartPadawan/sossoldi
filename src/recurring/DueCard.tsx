import { CalendarBlankIcon, DotsThreeIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData, useLiveExpenses } from '../data/data-context'
import { postponeOccurrence } from '../data/expenses'
import { displayTitle } from '../data/selectors'
import type { Expense } from '../data/types'
import { usePick } from '../hooks/usePick'
import { addDaysYmd, formatDayMonth } from '../lib/dates'
import { formatCents } from '../lib/money'
import { rememberExpense } from '../sheet/recentlySeen'
import { useOpenExpense } from '../sheet/useExpenseSheet'
import { useExpenseActions } from '../expenses/useExpenseActions'
import { toConfirm } from './selectors'
import styles from './DueCard.module.css'

/** More than this and the card collapses the rest behind "Mostra le altre". */
const VISIBLE_ITEMS = 2

function reportRejection(showToast: (message: string, tone: 'error') => void) {
  return (error: unknown) => {
    console.warn('Occurrence write rejected', error)
    showToast(copy.expense.rejected, 'error')
  }
}

function PostponeDialog({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const user = useCurrentUser()
  const { today, categoryById } = useData()
  const { showToast } = useToast()
  const tomorrow = addDaysYmd(today, 1)
  const nextWeek = addDaysYmd(today, 7)
  const [date, setDate] = useState(tomorrow)
  const custom = date !== tomorrow && date !== nextWeek
  const valid = date > today

  return (
    <ConfirmDialog
      title={copy.recurring.postponeTitle}
      message={fill(copy.recurring.postponeMessage, { titolo: displayTitle(expense, categoryById) })}
      confirmLabel={copy.recurring.postpone}
      cancelLabel={copy.expense.cancel}
      tone="primary"
      confirmDisabled={!valid}
      onCancel={onClose}
      onConfirm={() => {
        if (!valid) return
        postponeOccurrence(expense, date, user.uid).catch(reportRejection(showToast))
        showToast(fill(copy.recurring.postponed, { data: formatDayMonth(date, today) }), 'success')
        onClose()
      }}
    >
      <div className={styles.dateChips}>
        <Chip selected={date === tomorrow} onClick={() => setDate(tomorrow)}>
          {copy.recurring.postponeTomorrow}
        </Chip>
        <Chip selected={date === nextWeek} onClick={() => setDate(nextWeek)}>
          {copy.recurring.postponeWeek}
        </Chip>
        <label className={`${styles.dateChip} ${custom ? styles.dateChipSelected : ''}`}>
          <CalendarBlankIcon size={20} aria-hidden="true" />
          <span>{custom ? formatDayMonth(date, today) : copy.recurring.postponeOther}</span>
          <input
            type="date"
            className={styles.dateInput}
            value={date}
            min={tomorrow}
            max="2100-12-31"
            onChange={(event) => event.target.value && setDate(event.target.value)}
            aria-label={copy.recurring.postponeOther}
          />
        </label>
      </div>
      {!valid && <p className={styles.error}>{copy.recurring.postponeMustBeFuture}</p>}
    </ConfirmDialog>
  )
}

/** Home: recurring occurrences waiting for the real amount. Hidden when empty. */
export function DueCard() {
  const { today, categoryById } = useData()
  const { pendingExpenses } = useLiveExpenses()
  const open = useOpenExpense()
  const quip = usePick(copy.recurring.toConfirm)
  const [postponing, setPostponing] = useState<Expense | null>(null)
  const { skip } = useExpenseActions()
  // Rimanda and Salta sit behind "⋯", one row at a time.
  const [moreFor, setMoreFor] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  const items = toConfirm(pendingExpenses, today)
  if (items.length === 0 && !postponing) return null
  const visible = showAll ? items : items.slice(0, VISIBLE_ITEMS)
  const hidden = items.length - visible.length

  return (
    <section className={styles.card} aria-labelledby="home-due">
      <div className={styles.header}>
        <h2 id="home-due" className={styles.title}>
          {copy.recurring.dueTitle}
        </h2>
        {items.length > 0 && <span className={styles.count}>{items.length}</span>}
      </div>
      <p className={styles.quip}>{quip}</p>
      <ul className={styles.list}>
        {visible.map((expense) => {
          const main = categoryById.get(expense.categoryId)
          const sub = expense.subcategoryId ? categoryById.get(expense.subcategoryId) : undefined
          const due = expense.dueDate ?? expense.date
          const when =
            due >= today ? copy.recurring.dueToday : fill(copy.recurring.dueOn, { data: formatDayMonth(due, today) })
          const title = displayTitle(expense, categoryById)
          const moreOpen = moreFor === expense.id
          const moreId = `due-more-${expense.id}`
          return (
            <li key={expense.id} className={styles.item}>
              <div className={styles.row}>
                <CategoryIcon icon={sub?.icon ?? main?.icon} color={main?.color} />
                <span className={styles.text}>
                  <span className={styles.name}>{title}</span>
                  <span className={styles.meta}>
                    {expense.postponedTo && <span className={styles.badge}>{copy.recurring.postponedLabel}</span>}
                    {expense.postponedTo ? fill(copy.recurring.dueOn, { data: formatDayMonth(due, today) }) : when}
                  </span>
                </span>
                <span className={`${styles.amount} amount`}>
                  {fill(copy.recurring.estimate, { importo: formatCents(expense.amountCents) })}
                </span>
              </div>
              {/* Conferma on the right, under the thumb; the rarer actions behind "⋯". */}
              <div className={styles.actions}>
                <button
                  type="button"
                  className={styles.more}
                  aria-expanded={moreOpen}
                  aria-controls={moreId}
                  aria-label={fill(copy.recurring.moreActions, { titolo: title })}
                  onClick={() => setMoreFor(moreOpen ? null : expense.id)}
                >
                  <DotsThreeIcon size={24} weight="bold" aria-hidden="true" />
                </button>
                <Button
                  className={styles.confirm}
                  onClick={() => {
                    rememberExpense(expense)
                    open(expense.id)
                  }}
                >
                  {copy.recurring.confirm}
                </Button>
              </div>
              {moreOpen && (
                <div id={moreId} className={styles.moreActions}>
                  <Button variant="soft" onClick={() => setPostponing(expense)}>
                    {copy.recurring.postpone}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setMoreFor(null)
                      skip(expense)
                    }}
                  >
                    {copy.recurring.skip}
                  </Button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {items.length > VISIBLE_ITEMS && (
        <Button variant="ghost" className={styles.showAll} onClick={() => setShowAll(!showAll)}>
          {showAll
            ? copy.recurring.showFewer
            : hidden === 1
              ? copy.recurring.showOther
              : fill(copy.recurring.showAll, { n: hidden })}
        </Button>
      )}

      <AnimatePresence>
        {postponing && <PostponeDialog key={postponing.id} expense={postponing} onClose={() => setPostponing(null)} />}
      </AnimatePresence>
    </section>
  )
}
