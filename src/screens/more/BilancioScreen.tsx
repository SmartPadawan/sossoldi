import { CaretRightIcon, ScalesIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useMemo } from 'react'
import { useRangeExpenses } from '../../analysis/useRangeExpenses'
import { BalancesSheet } from '../../balance/BalancesSheet'
import {
  BALANCE_START_YEAR,
  balancesYearDue,
  balanceTotal,
  yearBilancio,
  type YearBilancio,
} from '../../balance/bilancio'
import { Button } from '../../components/Button'
import { Skeleton } from '../../components/Skeleton'
import { copy, fill } from '../../copy/it'
import { useData } from '../../data/data-context'
import { isCounted, isOutOfTotals } from '../../data/selectors'
import type { Expense, YearEndBalances } from '../../data/types'
import { useUrlOverlay } from '../../hooks/useUrlOverlay'
import { formatDayMonthInstant } from '../../lib/dates'
import { formatCents, formatCentsRounded } from '../../lib/money'
import moreStyles from '../MoreScreen.module.css'
import styles from './BilancioScreen.module.css'
import { SettingsPage } from './SettingsPage'

/** Confirmed expenses per year: counted in the totals, and "fuori dai totali". */
function spendingByYear(expenses: Expense[], out: ReadonlySet<string>): Map<number, { spent: number; out: number }> {
  const byYear = new Map<number, { spent: number; out: number }>()
  for (const e of expenses) {
    if (!isCounted(e)) continue
    const year = Number(e.date.slice(0, 4))
    const entry = byYear.get(year) ?? { spent: 0, out: 0 }
    if (isOutOfTotals(e, out)) entry.out += e.amountCents
    else entry.spent += e.amountCents
    byYear.set(year, entry)
  }
  return byYear
}

/** "+12%" / "−3%" / "±0%"; null without a base. */
function change(current: number, previous: number): string | null {
  if (previous <= 0) return null
  const pct = Math.round(((current - previous) / previous) * 100)
  return pct === 0 ? '±0%' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`
}

function YearCard({ b, previous }: { b: YearBilancio; previous: YearBilancio | null }) {
  const headingId = `bilancio-${b.year}`
  const putAside = b.savedCents >= 0
  const incomeChange = previous ? change(b.incomeCents, previous.incomeCents) : null
  const spentChange = previous ? change(b.spentCents, previous.spentCents) : null
  return (
    <section className={moreStyles.card} aria-labelledby={headingId}>
      <h2 id={headingId} className={moreStyles.heading}>
        {fill(copy.bilancio.yearTitle, { anno: b.year })}
      </h2>
      <div>
        <p className={styles.label}>{copy.bilancio.income}</p>
        {b.incomeCents > 0 ? (
          <p className={`${styles.income} amount`}>≈ {formatCentsRounded(b.incomeCents)}</p>
        ) : (
          <p className={moreStyles.muted}>{copy.bilancio.incomeNone}</p>
        )}
      </div>
      <div className={styles.grid}>
        <div>
          <p className={styles.label}>{putAside ? copy.bilancio.saved : copy.bilancio.usedSavings}</p>
          <p className={`${styles.figure} ${putAside ? styles.positive : styles.negative} amount`}>
            {putAside ? '+' : '−'}
            {formatCentsRounded(Math.abs(b.savedCents))}
          </p>
          {b.savedShare !== null && b.savedShare > 0 && (
            <p className={moreStyles.muted}>
              {fill(copy.bilancio.savedShare, { pct: Math.round(b.savedShare * 100) })}
            </p>
          )}
        </div>
        <div>
          <p className={styles.label}>{copy.bilancio.spent}</p>
          <p className={`${styles.figure} amount`}>{formatCentsRounded(b.spentCents)}</p>
        </div>
      </div>
      {b.outOfTotalsCents > 0 && (
        <p className={moreStyles.muted}>
          {fill(copy.bilancio.outOfTotals, { importo: formatCentsRounded(b.outOfTotalsCents) })}
        </p>
      )}
      <p className={moreStyles.muted}>
        {fill(copy.bilancio.accounts, {
          inizio: formatCentsRounded(b.startCents),
          fine: formatCentsRounded(b.endCents),
          prima: b.year - 1,
          anno: b.year,
        })}
      </p>
      {(b.investedStartCents !== 0 || b.investedEndCents !== 0) && (
        <p className={moreStyles.muted}>
          {fill(copy.bilancio.split, {
            liquiditaInizio: formatCentsRounded(b.startCents - b.investedStartCents),
            liquiditaFine: formatCentsRounded(b.endCents - b.investedEndCents),
            investitiInizio: formatCentsRounded(b.investedStartCents),
            investitiFine: formatCentsRounded(b.investedEndCents),
          })}
        </p>
      )}
      {incomeChange && spentChange && (
        <p className={moreStyles.muted}>
          {fill(copy.bilancio.vsPrevious, { anno: b.year - 1, entrate: incomeChange, speso: spentChange })}
        </p>
      )}
      <p className={styles.formula}>{copy.bilancio.formula}</p>
    </section>
  )
}

/** Altro › Bilancio: balances at 31 December, put aside, spent, estimated income. */
export function BilancioScreen() {
  const { today, balancesByYear, balancesLoaded, outOfTotals, members } = useData()
  const editor = useUrlOverlay('saldi')
  const due = balancesYearDue(today)
  const years = [...balancesByYear.keys()].sort((a, b) => b - a)
  // A balance sheet needs both year ends.
  const sheetYears = years.filter((y) => balancesByYear.has(y - 1))
  const from = sheetYears.length > 0 ? `${Math.min(...sheetYears)}-01-01` : today
  const to = sheetYears.length > 0 ? `${Math.max(...sheetYears)}-12-31` : today
  const range = useRangeExpenses(from, to)
  const spending = useMemo(() => spendingByYear(range.expenses, outOfTotals), [range.expenses, outOfTotals])

  const bilancioOf = (year: number): YearBilancio | null => {
    const totals = spending.get(year) ?? { spent: 0, out: 0 }
    return yearBilancio(
      year,
      balancesByYear.get(year - 1)?.accounts,
      balancesByYear.get(year)?.accounts,
      totals.spent,
      totals.out,
    )
  }

  // ?saldi=<year>: the balances sheet, for a year already written or due.
  const target = editor.current !== null ? Number(editor.current) : null
  const existing = target !== null ? (balancesByYear.get(target) ?? null) : null
  const sheetOpen =
    target !== null &&
    Number.isInteger(target) &&
    balancesLoaded &&
    (existing !== null || (due !== null && target >= BALANCE_START_YEAR && target <= due))
  // A new year starts from the accounts of the latest year before it.
  const earlier = target === null ? undefined : years.find((y) => y < target)
  const previousAccounts = earlier === undefined ? [] : (balancesByYear.get(earlier)?.accounts ?? [])

  const showDue = balancesLoaded && due !== null && !balancesByYear.has(due)
  const firstDue = due !== null && !balancesByYear.has(due - 1)
  const showStart = balancesLoaded && due === null && years.length === 0

  return (
    <SettingsPage title={copy.bilancio.title} intro={copy.bilancio.intro}>
      <p className={moreStyles.muted}>{copy.bilancio.scope}</p>

      {!balancesLoaded && <Skeleton width="100%" height={160} />}

      {showStart && (
        <section className={moreStyles.card} aria-labelledby="bilancio-start">
          <h2 id="bilancio-start" className={moreStyles.heading}>
            <ScalesIcon size={24} weight="duotone" aria-hidden="true" />
            {fill(copy.bilancio.startTitle, { anno: BALANCE_START_YEAR + 1 })}
          </h2>
          <p className={moreStyles.muted}>
            {fill(copy.bilancio.startLine, {
              prima: BALANCE_START_YEAR,
              anno: BALANCE_START_YEAR + 1,
              dopo: BALANCE_START_YEAR + 2,
            })}
          </p>
        </section>
      )}

      {showDue && (
        <section className={`${moreStyles.card} ${styles.due}`} aria-labelledby="bilancio-due">
          <h2 id="bilancio-due" className={moreStyles.heading}>
            <ScalesIcon size={24} weight="duotone" aria-hidden="true" />
            {fill(copy.bilancio.dueTitle, { anno: due })}
          </h2>
          <p className={moreStyles.muted}>
            {firstDue
              ? fill(copy.bilancio.dueFirst, { prossimo: due + 1, dopo: due + 2 })
              : fill(copy.bilancio.dueLine, { anno: due })}
          </p>
          <Button className={styles.dueButton} onClick={() => editor.open(String(due))}>
            {copy.bilancio.dueButton}
          </Button>
        </section>
      )}

      {sheetYears.length > 0 &&
        (range.status === 'error' ? (
          <section className={moreStyles.card}>
            <p className={moreStyles.muted}>{copy.bilancio.failed}</p>
            <Button variant="soft" className={styles.dueButton} onClick={range.retry}>
              {copy.bilancio.retry}
            </Button>
          </section>
        ) : range.status === 'loading' ? (
          <section className={moreStyles.card} aria-busy="true">
            <p className={moreStyles.muted}>{copy.bilancio.loading}</p>
            <Skeleton width="60%" height={40} />
            <Skeleton width="100%" height={60} />
          </section>
        ) : (
          sheetYears.map((year) => {
            const b = bilancioOf(year)
            return b ? <YearCard key={year} b={b} previous={bilancioOf(year - 1)} /> : null
          })
        ))}

      {years.length > 0 && (
        <section className={moreStyles.group} aria-labelledby="bilancio-list">
          <h2 id="bilancio-list" className={moreStyles.groupTitle}>
            {copy.bilancio.listTitle}
          </h2>
          <ul className={moreStyles.rows}>
            {years.map((year) => {
              const balances = balancesByYear.get(year) as YearEndBalances
              const n = balances.accounts.length
              const count = n === 1 ? copy.bilancio.accountsOne : fill(copy.bilancio.accountsCount, { n })
              const updated = balances.updatedAt
                ? fill(copy.bilancio.updated, {
                    nome: members.get(balances.updatedBy)?.displayName ?? copy.expense.someone,
                    data: formatDayMonthInstant(balances.updatedAt),
                  })
                : null
              return (
                <li key={year}>
                  <button
                    type="button"
                    className={`${moreStyles.row} ${styles.rowButton}`}
                    aria-label={fill(copy.bilancio.edit, { anno: year })}
                    onClick={() => editor.open(String(year))}
                  >
                    <span className={styles.rowText}>
                      <strong>{fill(copy.bilancio.listRow, { anno: year })}</strong>
                      <span className={moreStyles.muted}>{updated ? `${count} · ${updated}` : count}</span>
                    </span>
                    <span className={`${styles.rowTotal} amount`}>{formatCents(balanceTotal(balances.accounts))}</span>
                    <CaretRightIcon size={18} aria-hidden="true" className={moreStyles.chevron} />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <AnimatePresence>
        {sheetOpen && target !== null && (
          <BalancesSheet
            key={target}
            year={target}
            existing={existing}
            previousAccounts={previousAccounts}
            onClose={editor.close}
          />
        )}
      </AnimatePresence>
    </SettingsPage>
  )
}
