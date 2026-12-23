import {
  CalendarStarIcon,
  CarIcon,
  CheckSquareIcon,
  CopyIcon,
  LightningIcon,
  PencilSimpleIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useCurrentUser } from '../auth/auth-context'
import { CarPicker } from '../cars/CarPicker'
import { expenseCarRelation } from '../cars/relation'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { updateExpenses } from '../data/bulk'
import { useData } from '../data/data-context'
import { displayTitle } from '../data/selectors'
import { setExpenseEvent } from '../data/spendingEvents'
import type { Expense } from '../data/types'
import { EventPicker } from '../events/EventPicker'
import { formatCents } from '../lib/money'
import { rememberExpense } from '../sheet/recentlySeen'
import { useExpenseSheet } from '../sheet/useExpenseSheet'
import { ShortcutEditSheet } from '../shortcuts/ShortcutEditSheet'
import styles from './ExpenseMenu.module.css'
import { useExpenseActions } from './useExpenseActions'

interface ActionProps {
  icon: ReactNode
  label: string
  detail?: string
  danger?: boolean
  onClick: () => void
}

function Action({ icon, label, detail, danger = false, onClick }: ActionProps) {
  return (
    <li>
      <button type="button" className={`${styles.action} ${danger ? styles.danger : ''}`} onClick={onClick}>
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
        <span className={styles.text}>
          <span>{label}</span>
          {detail && <span className={styles.detail}>{detail}</span>}
        </span>
      </button>
    </li>
  )
}

interface ExpenseMenuProps {
  expense: Expense
  onClose: () => void
  /** Only where the list supports it (Movimenti): select several expenses. */
  onSelect?: () => void
}

/** Long press on an expense: duplicate, event, car, select, edit, delete. */
export function ExpenseMenu({ expense, onClose, onSelect }: ExpenseMenuProps) {
  const user = useCurrentUser()
  const { categoryById, eventById, cars } = useData()
  const { showToast } = useToast()
  const { open } = useExpenseSheet()
  const { remove, duplicate } = useExpenseActions()
  const [choosingEvent, setChoosingEvent] = useState(false)
  const [choosingCar, setChoosingCar] = useState(false)
  const [savingShortcut, setSavingShortcut] = useState(false)
  const event = expense.eventId ? eventById.get(expense.eventId) : undefined
  const car = expense.carId ? cars.find((c) => c.id === expense.carId) : undefined
  // Proposed for car expenses, and to change (or undo) a link already there.
  const offerCar =
    car !== undefined ||
    (cars.some((c) => c.endDate === null) && expenseCarRelation(expense, categoryById) !== 'none')
  const title = `${displayTitle(expense, categoryById)} · ${formatCents(expense.amountCents)}`

  // "Salva come scorciatoia": the shortcut sheet takes the menu's place.
  if (savingShortcut) {
    return createPortal(
      <ShortcutEditSheet
        shortcut={null}
        draft={{
          title: displayTitle(expense, categoryById),
          amountCents: expense.amountCents,
          categoryId: expense.categoryId,
          subcategoryId: expense.subcategoryId,
          note: expense.note,
          icon: null,
        }}
        onClose={onClose}
      />,
      document.body,
    )
  }

  return createPortal(
    <Sheet title={title} closeLabel={copy.expense.close} onClose={onClose} size="auto">
      {choosingCar ? (
        <div className={styles.eventView}>
          <p className={styles.hint}>{copy.cars.linkHint}</p>
          <CarPicker
            value={expense.carId}
            onChange={(carId) => {
              updateExpenses([expense], { carId }, user.uid).catch((error: unknown) => {
                console.warn('Write rejected', error)
                showToast(copy.expense.rejected, 'error')
              })
              onClose()
              const auto = cars.find((c) => c.id === carId)?.name
              showToast(auto ? fill(copy.cars.linkedOne, { auto }) : copy.cars.unlinked, 'success')
            }}
          />
        </div>
      ) : choosingEvent ? (
        <div className={styles.eventView}>
          <p className={styles.hint}>{copy.expenseMenu.eventHint}</p>
          <EventPicker
            value={expense.eventId}
            onChange={(eventId) => {
              setExpenseEvent(expense, eventId, user.uid).catch((error: unknown) => {
                console.warn('Write rejected', error)
                showToast(copy.expense.rejected, 'error')
              })
              onClose()
              showToast(
                eventId
                  ? fill(copy.expenseMenu.movedToEvent, { evento: eventById.get(eventId)?.name ?? copy.events.field })
                  : copy.expenseMenu.removedFromEvent,
                'success',
              )
            }}
          />
        </div>
      ) : (
        <ul className={styles.actions}>
          <Action
            icon={<CopyIcon size={24} />}
            label={copy.expenseMenu.duplicate}
            detail={copy.expenseMenu.duplicateHint}
            onClick={() => {
              onClose()
              duplicate(expense)
            }}
          />
          <Action
            icon={<CalendarStarIcon size={24} />}
            label={event ? copy.expenseMenu.changeEvent : copy.expenseMenu.addToEvent}
            detail={event?.name}
            onClick={() => setChoosingEvent(true)}
          />
          {offerCar && (
            <Action
              icon={<CarIcon size={24} />}
              label={car ? copy.cars.changeOne : copy.cars.linkOne}
              detail={car?.name}
              onClick={() => setChoosingCar(true)}
            />
          )}
          <Action
            icon={<LightningIcon size={24} />}
            label={copy.shortcuts.fromExpense}
            detail={copy.shortcuts.fromExpenseHint}
            onClick={() => setSavingShortcut(true)}
          />
          {onSelect && (
            <Action
              icon={<CheckSquareIcon size={24} />}
              label={copy.expenseMenu.select}
              detail={copy.expenseMenu.selectHint}
              onClick={() => {
                onClose()
                onSelect()
              }}
            />
          )}
          <Action
            icon={<PencilSimpleIcon size={24} />}
            label={copy.expenseMenu.edit}
            onClick={() => {
              onClose()
              rememberExpense(expense)
              open(expense.id)
            }}
          />
          <Action
            icon={<TrashIcon size={24} />}
            label={copy.expense.delete}
            danger
            onClick={() => {
              onClose()
              remove(expense)
            }}
          />
        </ul>
      )}
    </Sheet>,
    document.body,
  )
}
