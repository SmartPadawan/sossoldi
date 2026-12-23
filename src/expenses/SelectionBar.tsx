import { CalendarStarIcon, CarIcon, SquaresFourIcon, TrashIcon, XIcon } from '@phosphor-icons/react'
import { Button } from '../components/Button'
import { copy, fill } from '../copy/it'
import { formatCents } from '../lib/money'
import styles from './SelectionBar.module.css'

interface SelectionBarProps {
  count: number
  totalCents: number
  allSelected: boolean
  onToggleAll: () => void
  onCategory: () => void
  onEvent: () => void
  /** Only when the house has a car. */
  onCar?: () => void
  onDelete: () => void
  onClose: () => void
}

/** Movimenti in selection mode: how many, their total, and what to do with them. */
export function SelectionBar(props: SelectionBarProps) {
  const { count, totalCents, allSelected } = props
  const none = count === 0
  return (
    <div className={styles.bar} role="toolbar" aria-label={copy.selection.toolbar}>
      <div className={styles.top}>
        <button type="button" className={styles.close} onClick={props.onClose} aria-label={copy.selection.close}>
          <XIcon size={22} aria-hidden="true" />
        </button>
        <p className={styles.count} aria-live="polite">
          <strong>{count === 1 ? copy.selection.one : fill(copy.selection.many, { n: count })}</strong>
          {!none && <span className={`${styles.total} amount`}>{formatCents(totalCents)}</span>}
        </p>
        <button type="button" className={styles.all} onClick={props.onToggleAll}>
          {allSelected ? copy.selection.none : copy.selection.all}
        </button>
      </div>
      <div className={`${styles.actions} ${props.onCar ? styles.four : ''}`}>
        <Button variant="soft" className={styles.action} disabled={none} onClick={props.onCategory}>
          <SquaresFourIcon size={20} aria-hidden="true" />
          {copy.selection.category}
        </Button>
        <Button variant="soft" className={styles.action} disabled={none} onClick={props.onEvent}>
          <CalendarStarIcon size={20} aria-hidden="true" />
          {copy.selection.event}
        </Button>
        {props.onCar && (
          <Button variant="soft" className={styles.action} disabled={none} onClick={props.onCar}>
            <CarIcon size={20} aria-hidden="true" />
            {copy.selection.car}
          </Button>
        )}
        <Button variant="ghost" className={`${styles.action} ${styles.delete}`} disabled={none} onClick={props.onDelete}>
          <TrashIcon size={20} aria-hidden="true" />
          {copy.expense.delete}
        </Button>
      </div>
    </div>
  )
}
