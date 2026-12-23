import { ArrowsClockwiseIcon, CaretLeftIcon, CaretRightIcon, PlusIcon, RepeatIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { Link } from 'react-router'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { RowsSkeleton } from '../components/Skeleton'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import type { Recurring } from '../data/types'
import { useUrlOverlay } from '../hooks/useUrlOverlay'
import { useRangeExpenses } from '../analysis/useRangeExpenses'
import { addDaysYmd, formatDayMonth } from '../lib/dates'
import { formatCents } from '../lib/money'
import { RecurringEditSheet } from '../recurring/RecurringEditSheet'
import { annualEstimate, describeFrequency, isEnded, nextDue, previousYearCosts, upcoming } from '../recurring/selectors'
import styles from './RecurringScreen.module.css'

const NEW = 'nuova'
const UPCOMING_DAYS = 7

function amountLabel(rec: Recurring): string {
  const amount = formatCents(rec.amountCents)
  return rec.amountType === 'variable' ? fill(copy.recurring.approx, { importo: amount }) : amount
}

export function RecurringScreen() {
  const { today, recurring, recurringLoaded, categoryById } = useData()
  const editor = useUrlOverlay('ricorrente')

  const soon = upcoming(recurring, today, UPCOMING_DAYS)
  // In a year: estimated (next 12 months) and real (last 12 months).
  // A whole year from the values of the recurring expenses; next to it, what last year really cost.
  const estimateTotal = recurring.reduce((sum, rec) => sum + annualEstimate(rec), 0)
  const lastYear = Number(today.slice(0, 4)) - 1
  const year = useRangeExpenses(`${lastYear}-01-01`, `${lastYear}-12-31`)
  const previous = previousYearCosts(recurring, year.expenses, today)
  const ready = year.status === 'ready'
  const tomorrow = addDaysYmd(today, 1)
  const target = editor.current
  const editing = target && target !== NEW ? (recurring.find((r) => r.id === target) ?? null) : null
  const sheetOpen = target === NEW || editing !== null

  function icon(rec: Recurring) {
    const main = categoryById.get(rec.categoryId)
    const sub = rec.subcategoryId ? categoryById.get(rec.subcategoryId) : undefined
    return <CategoryIcon icon={sub?.icon ?? main?.icon} color={main?.color} size={40} />
  }

  function dayLabel(date: string): string {
    if (date === today) return copy.recurring.today
    if (date === tomorrow) return copy.recurring.tomorrow
    return formatDayMonth(date, today)
  }

  return (
    <Screen>
      <Link to="/altro" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.recurring.back}
      </Link>
      <h1 className={styles.title}>{copy.recurring.title}</h1>
      <p className={styles.intro}>{copy.recurring.intro}</p>

      <Button onClick={() => editor.open(NEW)} className={styles.add}>
        <PlusIcon size={20} weight="bold" aria-hidden="true" />
        {copy.recurring.add}
      </Button>

      {!recurringLoaded ? (
        <RowsSkeleton rows={3} />
      ) : recurring.length === 0 ? (
        <EmptyState
          icon={<RepeatIcon size={48} weight="duotone" />}
          title={copy.recurring.emptyTitle}
          line={copy.recurring.emptyLine}
        />
      ) : (
        <>
          <section className={styles.card} aria-labelledby="recurring-soon">
            <h2 id="recurring-soon" className={styles.heading}>
              {copy.recurring.next7}
            </h2>
            {soon.length === 0 ? (
              <p className={styles.muted}>{copy.recurring.next7Empty}</p>
            ) : (
              <ul className={styles.soon}>
                {soon.map(({ date, recurring: rec }) => (
                  <li key={`${rec.id}-${date}`} className={styles.soonItem}>
                    <span className={styles.soonDay}>{dayLabel(date)}</span>
                    <span className={styles.soonTitle}>{rec.title}</span>
                    <span className="amount">{amountLabel(rec)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={styles.card} aria-labelledby="recurring-year">
            <h2 id="recurring-year" className={styles.heading}>
              {copy.recurring.yearTitle}
            </h2>
            <div className={styles.yearGrid}>
              <div>
                <p className={styles.meta}>{copy.recurring.yearEstimate}</p>
                <p className={`${styles.yearAmount} amount`}>{formatCents(estimateTotal)}</p>
              </div>
              <div>
                <p className={styles.meta}>{fill(copy.recurring.yearReal, { anno: lastYear })}</p>
                <p className={`${styles.yearAmount} amount`}>
                  {ready ? (previous.total ? formatCents(previous.total) : '—') : '…'}
                </p>
              </div>
            </div>
            <p className={styles.muted}>
              {copy.recurring.yearEstimateHint}{' '}
              {year.status === 'error'
                ? copy.recurring.yearFailed
                : ready && !previous.total && fill(copy.recurring.yearRealNone, { anno: lastYear })}
            </p>
          </section>

          <section aria-labelledby="recurring-all" className={styles.section}>
            <h2 id="recurring-all" className={styles.heading}>
              {copy.recurring.all}
            </h2>
            <ul className={styles.list}>
              {recurring.map((rec) => {
                const next = nextDue(rec, today)
                const status = !rec.active
                  ? copy.recurring.paused
                  : isEnded(rec, today)
                    ? copy.recurring.ended
                    : null
                return (
                  <li key={rec.id}>
                    <button type="button" className={styles.row} onClick={() => editor.open(rec.id)}>
                      {icon(rec)}
                      <span className={styles.text}>
                        <span className={styles.name}>
                          {rec.title}
                          {rec.pendingSync && (
                            <ArrowsClockwiseIcon size={14} aria-label={copy.movements.pendingSync} role="img" />
                          )}
                        </span>
                        <span className={styles.meta}>{describeFrequency(rec.frequency, rec.startDate)}</span>
                        <span className={styles.meta}>
                          {[
                            annualEstimate(rec)
                              ? fill(copy.recurring.perYear, { importo: formatCents(annualEstimate(rec)) })
                              : '',
                            ready && previous.costs.get(rec.id)
                              ? fill(copy.recurring.perYearReal, {
                                  importo: formatCents(previous.costs.get(rec.id) ?? 0),
                                  anno: lastYear,
                                })
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <span className={styles.meta}>
                          {status ? (
                            <span className={styles.badge}>{status}</span>
                          ) : next ? (
                            fill(copy.recurring.nextDue, { data: dayLabel(next) })
                          ) : (
                            copy.recurring.noNextDue
                          )}
                        </span>
                      </span>
                      <span className={styles.side}>
                        <span className={`${styles.amount} amount`}>{amountLabel(rec)}</span>
                        {rec.amountType === 'variable' && (
                          <span className={styles.meta}>{copy.recurring.variableShort}</span>
                        )}
                      </span>
                      <CaretRightIcon size={18} aria-hidden="true" className={styles.chevron} />
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}

      <AnimatePresence>
        {sheetOpen && <RecurringEditSheet key={target} recurring={editing} onClose={editor.close} />}
      </AnimatePresence>
    </Screen>
  )
}
