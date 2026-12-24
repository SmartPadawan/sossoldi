import {
  ArchiveIcon,
  CalendarStarIcon,
  CaretLeftIcon,
  CaretRightIcon,
  LockIcon,
  LockOpenIcon,
  PencilSimpleIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useId, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { RowsSkeleton } from '../components/Skeleton'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { GENERALI_ID } from '../data/seed'
import {
  createEvent,
  deleteEvent,
  eventName,
  renameEvent,
  setEventArchived,
  setEventClosed,
} from '../data/spendingEvents'
import type { Expense, SpendingEvent } from '../data/types'
import { eventSummary } from '../events/summary'
import { useEventExpenses } from '../events/useEventExpenses'
import { ExpenseRow } from '../expenses/ExpenseRow'
import { formatDayMonth } from '../lib/dates'
import { formatCents } from '../lib/money'
import styles from './EventsScreen.module.css'

function useRejected() {
  const { showToast } = useToast()
  return (error: unknown) => {
    console.warn('Event write rejected', error)
    showToast(copy.expense.rejected, 'error')
  }
}

/** "3 spese · 10–15 ago" */
function describe(expenses: Expense[], today: string): string {
  const { count, from, to } = eventSummary(expenses)
  if (count === 0 || !from || !to) return copy.events.noExpenses
  const n = count === 1 ? copy.events.oneExpense : fill(copy.events.expenses, { n: count })
  const dates = from === to ? formatDayMonth(from, today) : `${formatDayMonth(from, today)} – ${formatDayMonth(to, today)}`
  return `${n} · ${dates}`
}

/** Name dialog, for "Nuovo evento" and "Rinomina". */
function NameDialog({
  title,
  confirmLabel,
  initial,
  onSave,
  onClose,
}: {
  title: string
  confirmLabel: string
  initial: string
  onSave: (name: string) => void
  onClose: () => void
}) {
  const [name, setName] = useState(initial)
  const inputId = useId()
  const valid = eventName(name) !== ''
  return (
    <ConfirmDialog
      title={title}
      message={copy.events.nameHint}
      confirmLabel={confirmLabel}
      cancelLabel={copy.expense.cancel}
      tone="primary"
      confirmDisabled={!valid}
      onCancel={onClose}
      onConfirm={() => valid && onSave(name)}
    >
      <label htmlFor={inputId} className="visually-hidden">
        {copy.events.nameLabel}
      </label>
      <input
        id={inputId}
        className={styles.input}
        maxLength={40}
        autoComplete="off"
        placeholder={copy.events.namePlaceholder}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
    </ConfirmDialog>
  )
}

/** Events with their total, one row each. */
function EventList({ events }: { events: SpendingEvent[] }) {
  const { today } = useData()
  const { loaded, failed, byEvent } = useEventExpenses()
  return (
    <>
      <ul className={styles.list}>
        {events.map((event) => {
          const expenses = byEvent.get(event.id) ?? []
          return (
            <li key={event.id}>
              <Link to={`/altro/eventi/${event.id}`} className={styles.eventRow}>
                <span className={styles.eventText}>
                  <strong>
                    {event.name}
                    {event.closed && !event.archived && <span className={styles.closedTag}>{copy.events.closedTag}</span>}
                  </strong>
                  <span className={styles.muted}>{loaded ? describe(expenses, today) : '…'}</span>
                </span>
                <span className={`${styles.eventTotal} amount`}>
                  {loaded ? formatCents(eventSummary(expenses).totalCents) : ''}
                </span>
                <CaretRightIcon size={20} aria-hidden="true" />
              </Link>
            </li>
          )
        })}
      </ul>
      {failed && <p className={styles.muted}>{copy.events.loadFailed}</p>}
    </>
  )
}

/** Altro › Eventi › Archivio: archived events (closed, out of the list). */
export function EventsArchiveScreen() {
  const { events, eventsLoaded } = useData()
  const archived = events.filter((e) => e.archived)
  return (
    <Screen>
      <Link to="/altro/eventi" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.events.title}
      </Link>
      <h1 className={styles.title}>{copy.events.archiveTitle}</h1>
      <p className={styles.intro}>{copy.events.archiveIntro}</p>
      {!eventsLoaded ? (
        <RowsSkeleton rows={4} />
      ) : archived.length === 0 ? (
        <p className={styles.muted}>{copy.events.archiveEmpty}</p>
      ) : (
        <EventList events={archived} />
      )}
    </Screen>
  )
}

/** Altro › Eventi: open and closed events with their total; archived ones in "Archivio". */
export function EventsScreen() {
  const user = useCurrentUser()
  const { events, eventsLoaded } = useData()
  const navigate = useNavigate()
  const rejected = useRejected()
  const [creating, setCreating] = useState(false)
  const listed = events.filter((e) => !e.archived)
  const archivedCount = events.length - listed.length

  return (
    <Screen>
      <Link to="/altro" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.events.back}
      </Link>
      <h1 className={styles.title}>{copy.events.title}</h1>
      <p className={styles.intro}>{copy.events.intro}</p>
      <Button className={styles.add} onClick={() => setCreating(true)}>
        <CalendarStarIcon size={20} aria-hidden="true" />
        {copy.events.new}
      </Button>

      {!eventsLoaded ? (
        <RowsSkeleton rows={4} />
      ) : listed.length === 0 ? (
        <EmptyState
          icon={<CalendarStarIcon size={48} weight="duotone" />}
          title={copy.events.emptyTitle}
          line={copy.events.emptyLine}
        />
      ) : (
        <EventList events={listed} />
      )}
      {listed.length > 0 && <p className={styles.muted}>{copy.events.states}</p>}
      {archivedCount > 0 && (
        <Link to="/altro/eventi/archivio" className={styles.archiveLink}>
          <ArchiveIcon size={20} aria-hidden="true" />
          {fill(copy.events.archiveLink, { n: archivedCount })}
        </Link>
      )}

      <AnimatePresence>
        {creating && (
          <NameDialog
            title={copy.events.new}
            confirmLabel={copy.events.create}
            initial=""
            onClose={() => setCreating(false)}
            onSave={(name) => {
              const { id, write } = createEvent(name, user.uid)
              write.catch(rejected)
              setCreating(false)
              void navigate(`/altro/eventi/${id}`, { state: { created: true } })
            }}
          />
        )}
      </AnimatePresence>
    </Screen>
  )
}

/** Altro › Eventi › one event: total, categories, expenses. */
export function EventDetailScreen() {
  const { id = '' } = useParams()
  const user = useCurrentUser()
  const { today, eventById, categoryById, eventsLoaded } = useData()
  const { loaded, byEvent } = useEventExpenses()
  const navigate = useNavigate()
  const { showToast } = useToast()
  const rejected = useRejected()
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const event: SpendingEvent | undefined = eventById.get(id)

  // Just created: the listener hands it out a moment later.
  const created = (useLocation().state as { created?: boolean } | null)?.created === true

  // Deleted (here or on the other phone): back to the list.
  if (eventsLoaded && !event && !created) return <Navigate to="/altro/eventi" replace />
  if (!event) return <RowsSkeleton rows={4} />

  const expenses = byEvent.get(event.id) ?? []
  const summary = eventSummary(expenses)

  return (
    <Screen>
      <Link to={event.archived ? '/altro/eventi/archivio' : '/altro/eventi'} className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {event.archived ? copy.events.archiveTitle : copy.events.title}
      </Link>
      <h1 className={styles.title}>{event.name}</h1>
      {event.archived ? (
        <p className={styles.intro}>{copy.events.archivedNote}</p>
      ) : (
        event.closed && <p className={styles.intro}>{copy.events.closedNote}</p>
      )}

      <section className={styles.card} aria-labelledby="event-total">
        <h2 id="event-total" className={styles.label}>
          {copy.events.total}
        </h2>
        {loaded ? (
          <>
            <p className={`${styles.total} amount`}>{formatCents(summary.totalCents)}</p>
            <p className={styles.muted}>{describe(expenses, today)}</p>
          </>
        ) : (
          <RowsSkeleton rows={1} />
        )}
        {summary.byCategory.length > 1 && (
          <ul className={styles.categories} aria-label={copy.events.byCategory}>
            {summary.byCategory.map(({ categoryId, cents }) => {
              // Unknown (deleted) categories count as "Generali", like everywhere else.
              const category = categoryById.get(categoryId) ?? categoryById.get(GENERALI_ID)
              return (
                <li key={categoryId} className={styles.category}>
                  <CategoryIcon icon={category?.icon} color={category?.color} size={28} />
                  <span className={styles.categoryName}>{category?.name}</span>
                  <span className="amount">{formatCents(cents)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className={styles.tools}>
        <Button
          variant="soft"
          onClick={() => {
            setEventClosed(event.id, !event.closed, user.uid).catch(rejected)
            showToast(event.closed ? copy.events.reopened : copy.events.closedToast, 'success')
          }}
        >
          {event.closed ? <LockOpenIcon size={20} aria-hidden="true" /> : <LockIcon size={20} aria-hidden="true" />}
          {event.closed ? copy.events.reopen : copy.events.close}
        </Button>
        <Button
          variant="soft"
          onClick={() => {
            setEventArchived(event.id, !event.archived, user.uid).catch(rejected)
            showToast(event.archived ? copy.events.unarchivedToast : copy.events.archivedToast, 'success')
          }}
        >
          <ArchiveIcon size={20} aria-hidden="true" />
          {event.archived ? copy.events.unarchive : copy.events.archive}
        </Button>
        <Button variant="soft" onClick={() => setDialog('rename')}>
          <PencilSimpleIcon size={20} aria-hidden="true" />
          {copy.events.rename}
        </Button>
        <Button variant="ghost" className={styles.delete} onClick={() => setDialog('delete')}>
          <TrashIcon size={20} aria-hidden="true" />
          {copy.expense.delete}
        </Button>
      </div>

      <section aria-labelledby="event-expenses">
        <h2 id="event-expenses" className={styles.sectionTitle}>
          {copy.events.expensesTitle}
        </h2>
        {!loaded ? (
          <RowsSkeleton rows={3} />
        ) : expenses.length === 0 ? (
          <p className={styles.muted}>{copy.events.emptyEvent}</p>
        ) : (
          <ul className={styles.expenses}>
            {expenses.map((expense) => (
              <li key={expense.id}>
                <ExpenseRow expense={expense} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <AnimatePresence>
        {dialog === 'rename' && (
          <NameDialog
            title={copy.events.rename}
            confirmLabel={copy.expense.save}
            initial={event.name}
            onClose={() => setDialog(null)}
            onSave={(name) => {
              renameEvent(event.id, name, user.uid).catch(rejected)
              setDialog(null)
            }}
          />
        )}
        {dialog === 'delete' && (
          <ConfirmDialog
            title={fill(copy.events.deleteTitle, { evento: event.name })}
            message={copy.events.deleteMessage}
            confirmLabel={copy.expense.delete}
            cancelLabel={copy.expense.cancel}
            onCancel={() => setDialog(null)}
            onConfirm={() => {
              setDialog(null)
              deleteEvent(event.id, user.uid)
                .then(() => {
                  showToast(copy.events.deleted, 'info')
                  void navigate('/altro/eventi', { replace: true })
                })
                .catch((error: unknown) => {
                  console.warn('Event delete failed', error)
                  showToast(copy.events.deleteFailed, 'error')
                })
            }}
          />
        )}
      </AnimatePresence>
    </Screen>
  )
}
