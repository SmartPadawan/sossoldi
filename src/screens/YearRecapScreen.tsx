import {
  CalendarBlankIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ListNumbersIcon,
  RepeatIcon,
  ScalesIcon,
  TrendDownIcon,
  TrendUpIcon,
} from '@phosphor-icons/react'
import { useMemo, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { formatShare } from '../analysis/charts/format'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Chip } from '../components/Chip'
import { CountUp } from '../components/CountUp'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { RowsSkeleton, Skeleton } from '../components/Skeleton'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { GENERALI_ID } from '../data/seed'
import { ExpenseRow } from '../expenses/ExpenseRow'
import { DEFAULT_FILTERS, type MovementFilters } from '../expenses/movementFilters'
import { useAllExpenses } from '../history/useAllExpenses'
import { usePick } from '../hooks/usePick'
import { yearComparison } from '../insights/yearComparison'
import { defaultRecapYear, recapYears, yearRecap, type YearCategory, type YearRecap } from '../insights/yearRecap'
import { addDaysYmd, formatDayHeading, formatDayMonth, formatMonth, nextMonthStart } from '../lib/dates'
import { formatCents, formatCentsRounded } from '../lib/money'
import styles from './YearRecapScreen.module.css'

function monthName(ymd: string): string {
  return formatMonth(ymd).split(' ')[0]
}

/** "+6% sul 2025" next to a category; null when the years can't be compared. */
function versus({ cents, previousCents }: YearCategory, year: number): string | null {
  if (previousCents === null) return null
  const anno = year - 1
  if (previousCents <= 0) return fill(copy.yearRecap.versusNew, { anno })
  const pct = Math.round(((cents - previousCents) / previousCents) * 100)
  if (pct === 0) return fill(copy.yearRecap.versusSame, { anno })
  return fill(copy.yearRecap.versus, { segno: pct > 0 ? '+' : '−', pct: Math.abs(pct), anno })
}

/** Twelve columns, each one a button to its month's expenses. */
function Months({ recap, onOpen }: { recap: YearRecap; onOpen: (month: string) => void }) {
  const max = Math.max(...recap.months.map((m) => m.cents), 1)
  return (
    <>
      <ol className={styles.months}>
        {recap.months.map((m) => {
          const name = monthName(m.month)
          const mark = m === recap.highest ? styles.highest : m === recap.lightest ? styles.lightest : ''
          return (
            <li key={m.month}>
              <button
                type="button"
                className={`${styles.month} ${mark}`}
                disabled={m.cents === 0}
                onClick={() => onOpen(m.month)}
                aria-label={fill(copy.yearRecap.monthLabel, { mese: name, importo: formatCents(m.cents) })}
              >
                <span className={styles.track}>
                  <span
                    className={styles.column}
                    style={{ '--height': `${m.cents > 0 ? Math.max((m.cents / max) * 100, 2) : 0}%` } as CSSProperties}
                  />
                </span>
                <span className={styles.initial}>{name.charAt(0).toUpperCase()}</span>
              </button>
            </li>
          )
        })}
      </ol>
      <ul className={styles.marks}>
        <li>
          <span className={`${styles.swatch} ${styles.highestSwatch}`} aria-hidden="true" />
          {fill(copy.yearRecap.highest, {
            mese: monthName(recap.highest.month),
            importo: formatCentsRounded(recap.highest.cents),
          })}
        </li>
        {recap.lightest && (
          <li>
            <span className={`${styles.swatch} ${styles.lightestSwatch}`} aria-hidden="true" />
            {fill(copy.yearRecap.lightest, {
              mese: monthName(recap.lightest.month),
              importo: formatCentsRounded(recap.lightest.cents),
            })}
          </li>
        )}
      </ul>
    </>
  )
}

function Recap({ recap }: { recap: YearRecap }) {
  const { categoryById, eventById } = useData()
  const navigate = useNavigate()
  const line = usePick(recap.ongoing ? copy.yearRecap.linesOngoing : copy.yearRecap.lines)
  const risenComment = usePick(copy.yearRecap.risenComment)
  const fallenComment = usePick(copy.yearRecap.fallenComment)
  const { year } = recap

  function openMovements(filters: Partial<MovementFilters>) {
    void navigate('/movimenti', { state: { filters: { ...DEFAULT_FILTERS, period: 'custom', ...filters } } })
  }

  const events = recap.events.flatMap(({ eventId, ...rest }) => {
    const event = eventById.get(eventId)
    return event ? [{ event, ...rest }] : []
  })

  return (
    <>
      <section className={styles.card} aria-labelledby="year-total">
        <h1 id="year-total" className={styles.title}>
          {fill(recap.ongoing ? copy.yearRecap.titleOngoing : copy.yearRecap.title, { anno: year })}
        </h1>
        <p className={styles.muted}>{fill(line, { anno: year })}</p>
        <p className={`${styles.total} amount`}>
          <CountUp value={recap.totalCents} format={formatCents} />
        </p>
        <p className={styles.muted}>{yearComparison(recap)}</p>
        {recap.monthlyAverageCents !== null && (
          <p className={styles.muted}>
            {fill(copy.yearRecap.average, { importo: formatCentsRounded(recap.monthlyAverageCents) })}
          </p>
        )}
        {recap.startsIn && (
          <p className={styles.muted}>{fill(copy.yearRecap.startsIn, { mese: monthName(recap.startsIn) })}</p>
        )}
        {recap.outOfTotalsCents > 0 && (
          <p className={styles.small}>
            {fill(copy.home.outOfTotals, { importo: formatCents(recap.outOfTotalsCents) })}
          </p>
        )}
      </section>

      <section className={styles.card} aria-labelledby="year-months">
        <h2 id="year-months" className={styles.heading}>
          {copy.yearRecap.months}
        </h2>
        <p className={styles.small}>{copy.yearRecap.monthsHint}</p>
        <Months
          recap={recap}
          onOpen={(month) => openMovements({ customFrom: month, customTo: addDaysYmd(nextMonthStart(month), -1) })}
        />
      </section>

      <section className={styles.card} aria-labelledby="year-categories">
        <h2 id="year-categories" className={styles.heading}>
          {copy.yearRecap.categories}
        </h2>
        <p className={styles.small}>{copy.yearRecap.categoriesHint}</p>
        <ul className={styles.rows}>
          {recap.categories.map((row) => {
            const category = categoryById.get(row.categoryId)
            const change = versus(row, year)
            return (
              <li key={row.categoryId}>
                <button
                  type="button"
                  className={styles.row}
                  onClick={() =>
                    openMovements({
                      customFrom: `${year}-01-01`,
                      customTo: `${year}-12-31`,
                      categoryIds: [row.categoryId],
                    })
                  }
                >
                  <CategoryIcon icon={category?.icon} color={category?.color} size={36} />
                  <span className={styles.name}>
                    <strong>{category?.name ?? copy.analysis.generali}</strong>
                    {change && <span className={styles.small}>{change}</span>}
                  </span>
                  <span className={styles.side}>
                    <strong className="amount">{formatCentsRounded(row.cents)}</strong>
                    <span className={styles.small}>{formatShare(row.share)}%</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      {(recap.risen || recap.fallen) && (
        <section className={styles.card} aria-labelledby="year-changes">
          <h2 id="year-changes" className={styles.heading}>
            {copy.yearRecap.changes}
          </h2>
          <ul className={styles.facts}>
            {recap.risen && (
              <li>
                <TrendUpIcon size={24} aria-hidden="true" />
                <span>
                  <strong>
                    {fill(copy.yearRecap.risen, {
                      categoria: categoryById.get(recap.risen.categoryId)?.name ?? copy.analysis.generali,
                      importo: formatCentsRounded(recap.risen.cents),
                    })}
                  </strong>
                  <span className={styles.small}>{risenComment}</span>
                </span>
              </li>
            )}
            {recap.fallen && (
              <li>
                <TrendDownIcon size={24} aria-hidden="true" />
                <span>
                  <strong>
                    {fill(copy.yearRecap.fallen, {
                      categoria: categoryById.get(recap.fallen.categoryId)?.name ?? copy.analysis.generali,
                      importo: formatCentsRounded(-recap.fallen.cents),
                    })}
                  </strong>
                  <span className={styles.small}>{fallenComment}</span>
                </span>
              </li>
            )}
          </ul>
        </section>
      )}

      <section aria-labelledby="year-top">
        <h2 id="year-top" className={styles.heading}>
          {copy.yearRecap.top}
        </h2>
        <ol className={styles.expenses}>
          {recap.topExpenses.map((expense) => (
            <li key={expense.id}>
              <span className={styles.when}>{formatDayMonth(expense.date, expense.date)}</span>
              <ExpenseRow expense={expense} />
            </li>
          ))}
        </ol>
      </section>

      {events.length > 0 && (
        <section className={styles.card} aria-labelledby="year-events">
          <h2 id="year-events" className={styles.heading}>
            {copy.yearRecap.events}
          </h2>
          <ul className={styles.rows}>
            {events.map(({ event, cents, count }) => (
              <li key={event.id}>
                <Link to={`/altro/eventi/${event.id}`} className={styles.row}>
                  <span className={styles.name}>
                    <strong>{event.name}</strong>
                    <span className={styles.small}>
                      {count === 1 ? copy.yearRecap.eventRowOne : fill(copy.yearRecap.eventRow, { n: count })}
                    </span>
                  </span>
                  <strong className="amount">{formatCentsRounded(cents)}</strong>
                  <CaretRightIcon size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.card} aria-labelledby="year-facts">
        <h2 id="year-facts" className={styles.heading}>
          {copy.yearRecap.facts}
        </h2>
        <ul className={styles.facts}>
          <li>
            <ListNumbersIcon size={24} aria-hidden="true" />
            <span>
              {recap.count === 1
                ? copy.yearRecap.countOne
                : fill(copy.yearRecap.count, { n: recap.count.toLocaleString('it-IT') })}
            </span>
          </li>
          <li>
            <CalendarBlankIcon size={24} aria-hidden="true" />
            <span>
              {fill(copy.yearRecap.topDay, {
                giorno: formatDayHeading(recap.topDay.date, recap.topDay.date),
                importo: formatCents(recap.topDay.cents),
              })}
            </span>
          </li>
          {recap.topTitle && (
            <li>
              <RepeatIcon size={24} aria-hidden="true" />
              <span>{fill(copy.yearRecap.topTitle, { titolo: recap.topTitle.title, n: recap.topTitle.count })}</span>
            </li>
          )}
        </ul>
      </section>

      <Link to="/altro/bilancio" className={styles.link}>
        <ScalesIcon size={20} aria-hidden="true" />
        {copy.yearRecap.bilancio}
      </Link>
    </>
  )
}

/** Analisi › L'anno in breve: one year on one page. */
export function YearRecapScreen() {
  const { today, categoryById, outOfTotals } = useData()
  const wanted = Number(useParams().year)
  const navigate = useNavigate()
  const { expenses, status, retry } = useAllExpenses()

  const years = useMemo(() => recapYears(expenses, outOfTotals, today), [expenses, outOfTotals, today])
  const year = years.includes(wanted) ? wanted : defaultRecapYear(years, today)
  const recap = useMemo(
    () =>
      year === null
        ? null
        : yearRecap(expenses, year, today, outOfTotals, (id) => (categoryById.has(id) ? id : GENERALI_ID)),
    [expenses, year, today, outOfTotals, categoryById],
  )

  return (
    <Screen>
      <Link to="/analisi" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.analysis.title}
      </Link>
      {status === 'loading' ? (
        <>
          <h1 className={styles.title}>{copy.yearRecap.menu}</h1>
          <Skeleton width="100%" height={200} />
          <RowsSkeleton rows={4} />
        </>
      ) : status === 'error' ? (
        <>
          <h1 className={styles.title}>{copy.yearRecap.menu}</h1>
          <p className={styles.muted}>
            {copy.yearRecap.loadFailed}{' '}
            <button type="button" className={styles.linkButton} onClick={retry}>
              {copy.yearRecap.retry}
            </button>
          </p>
        </>
      ) : !recap ? (
        <>
          <h1 className={styles.title}>{copy.yearRecap.menu}</h1>
          <EmptyState
            icon={<CalendarBlankIcon size={48} weight="duotone" />}
            title={copy.yearRecap.emptyTitle}
            line={copy.yearRecap.empty}
          />
        </>
      ) : (
        <>
          {years.length > 1 && (
            <div className={styles.years} role="group" aria-label={copy.yearRecap.years}>
              {years.map((y) => (
                <Chip
                  key={y}
                  selected={y === year}
                  onClick={() => void navigate(`/analisi/anno/${y}`, { replace: true })}
                >
                  {y}
                </Chip>
              ))}
            </div>
          )}
          <Recap key={year} recap={recap} />
        </>
      )}
    </Screen>
  )
}
