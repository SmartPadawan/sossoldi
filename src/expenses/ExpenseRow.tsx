import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CircleIcon,
  CloudArrowUpIcon,
  ReceiptIcon,
  TrendUpIcon,
} from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { memo, useContext, useId, useState } from 'react'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Avatar } from '../components/Avatar'
import { copy, fill } from '../copy/it'
import { UnusualContext, useData } from '../data/data-context'
import { categoryPath, displayTitle, isOutOfTotals } from '../data/selectors'
import type { Expense } from '../data/types'
import { formatCents } from '../lib/money'
import { rememberExpense } from '../sheet/recentlySeen'
import { useLongPress } from '../hooks/useLongPress'
import { useOpenExpense } from '../sheet/useExpenseSheet'
import { useCurrentUser } from '../auth/auth-context'
import { isNewForMe, useLastVisit } from '../insights/lastVisit'
import { ExpenseMenu } from './ExpenseMenu'
import { useSelection } from './selection-context'
import styles from './ExpenseRow.module.css'

/**
 * One expense in a list; a tap opens it for editing (or selects it, in Movimenti's selection mode).
 * Memo: lists are long, and a change usually touches one row.
 */
export const ExpenseRow = memo(function ExpenseRow({ expense }: { expense: Expense }) {
  const { categoryById, members, outOfTotals } = useData()
  const out = isOutOfTotals(expense, outOfTotals)
  const unusual = useContext(UnusualContext).has(expense.id)
  const user = useCurrentUser()
  const fresh = isNewForMe(expense, user.uid, useLastVisit())
  const open = useOpenExpense()
  const main = categoryById.get(expense.categoryId)
  const sub = expense.subcategoryId ? categoryById.get(expense.subcategoryId) : undefined
  const title = displayTitle(expense, categoryById)
  const path = categoryPath(expense, categoryById)
  const author = members.get(expense.createdBy)
  const [menuOpen, setMenuOpen] = useState(false)
  const selection = useSelection()
  const selecting = selection?.active ?? false
  const selected = selecting && (selection?.selected.has(expense.id) ?? false)
  const { guardClick, ...pressHandlers } = useLongPress(() =>
    selecting ? selection?.toggle(expense.id) : setMenuOpen(true),
  )
  const hintId = useId()

  return (
    <>
      <button
        type="button"
        className={`${styles.row} ${selected ? styles.selected : ''}`}
        aria-describedby={selecting ? undefined : hintId}
        aria-pressed={selecting ? selected : undefined}
        {...pressHandlers}
        onClick={guardClick(() => {
          if (selecting) {
            selection?.toggle(expense.id)
            return
          }
          rememberExpense(expense)
          open(expense.id)
        })}
      >
        {selecting &&
          (selected ? (
            <CheckCircleIcon size={26} weight="fill" className={styles.check} aria-hidden="true" />
          ) : (
            <CircleIcon size={26} className={styles.uncheck} aria-hidden="true" />
          ))}
        <CategoryIcon icon={sub?.icon ?? main?.icon} color={main?.color} />
        <span className={styles.main}>
          <span className={styles.title}>
            {fresh && (
              <span className={styles.fresh}>
                <span className="visually-hidden">{copy.lastVisit.rowLabel}</span>
              </span>
            )}
            {title}
          </span>
          <span className={styles.path}>{out ? fill(copy.movements.outOfTotals, { categoria: path }) : path}</span>
        </span>
        <span className={styles.side}>
          <span className={`${styles.amount} ${out ? styles.outAmount : ''} amount`}>
            {formatCents(expense.amountCents)}
          </span>
          <span className={styles.meta}>
            {unusual && (
              <TrendUpIcon
                size={16}
                weight="bold"
                className={styles.unusual}
                aria-label={copy.unusual.rowLabel}
                role="img"
              />
            )}
            {expense.pendingSync && (
              <ArrowsClockwiseIcon size={16} aria-label={copy.movements.pendingSync} role="img" />
            )}
            {expense.receipt && <ReceiptIcon size={16} aria-label={copy.movements.receiptIcon} role="img" />}
            {!expense.receipt && expense.receiptPending && (
              <CloudArrowUpIcon size={16} aria-label={copy.movements.receiptUploadIcon} role="img" />
            )}
            <Avatar member={author} size={20} others={[...members.values()]} />
          </span>
        </span>
        {/* The avatar is decorative: the author is part of the row's accessible name. */}
        {author && (
          <span className="visually-hidden">{fill(copy.movements.addedBy, { nome: author.displayName })}</span>
        )}
      </button>
      <span id={hintId} className="visually-hidden">
        {copy.expenseMenu.longPressHint}
      </span>
      <AnimatePresence>
        {menuOpen && (
          <ExpenseMenu
            expense={expense}
            onClose={() => setMenuOpen(false)}
            onSelect={selection ? () => selection.start(expense.id) : undefined}
          />
        )}
      </AnimatePresence>
    </>
  )
})
