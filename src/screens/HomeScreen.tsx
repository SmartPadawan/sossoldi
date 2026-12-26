import { WalletIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { useCurrentUser } from '../auth/auth-context'
import { BalancesReminderCard } from '../balance/BalancesReminderCard'
import { BackupReminderCard } from '../backup/BackupReminderCard'
import { BudgetBars } from '../budget/BudgetBars'
import { CarDeadlinesCard } from '../cars/CarDeadlinesCard'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { CountUp } from '../components/CountUp'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { RowsSkeleton, Skeleton } from '../components/Skeleton'
import { copy, fill } from '../copy/it'
import { useData, useLiveExpenses } from '../data/data-context'
import { inTotals, isCounted, isOutOfTotals, latestExpenses, monthSummary, outOfTotalsInRange } from '../data/selectors'
import { incomingNames, stillToCome } from '../recurring/selectors'
import { isNewForMe, useLastVisit } from '../insights/lastVisit'
import { ExpenseRow } from '../expenses/ExpenseRow'
import { MonthRecapCard } from '../insights/MonthRecapCard'
import { YearRecapCard } from '../insights/YearRecapCard'
import { DueCard } from '../recurring/DueCard'
import { usePick } from '../hooks/usePick'
import { specialDay } from '../insights/localDay'
import { usePreference } from '../hooks/usePreference'
import { formatMonth, monthStart, nextMonthStart, sameDayPreviousMonth } from '../lib/dates'
import { formatCents } from '../lib/money'
import { RefusedCard } from '../outbox/RefusedCard'
import { RefusedWritesCard } from '../outbox/RefusedWritesCard'
import { ShortcutButtons } from '../shortcuts/ShortcutButtons'
import { useOpenExpense } from '../sheet/useExpenseSheet'
import styles from './HomeScreen.module.css'

export function HomeScreen() {
  const user = useCurrentUser()
  const { me, members, today, outOfTotals, recurring } = useData()
  const { liveExpenses, expensesLoaded, pendingExpenses } = useLiveExpenses()
  const open = useOpenExpense()
  // A greeting only on special days (Natale, the local patron…).
  const greeting = usePick(specialDay(today)?.greeting ?? [null])
  const emptyLine = usePick(copy.home.empty)
  const name = me?.displayName || user.displayName?.split(' ')[0] || copy.home.fallbackName

  const summary = monthSummary(inTotals(liveExpenses, outOfTotals), today)
  // Listed in Movimenti, not counted above (Categorie › "Fuori dai totali").
  const outCents = outOfTotalsInRange(liveExpenses, outOfTotals, monthStart(today), nextMonthStart(today))
  // Recurring expenses still due this month: the total of mid-month doesn't tell the whole story.
  const incoming = stillToCome(recurring, pendingExpenses, today, (link) => isOutOfTotals(link, outOfTotals))
  const names = incomingNames(incoming)
  const others = new Set(incoming.items.map((i) => i.title)).size - names.length
  const incomingNamesText = others > 0 ? fill(copy.home.incomingMore, { nomi: names.join(', '), n: others }) : names.join(', ')
  // Who spent what this month (opt-in: Altro › Extra): me first, then the others.
  const [showSplit] = usePreference('showSplitByMember')
  const people = [...members.values()].sort((a, b) => Number(b.uid === user.uid) - Number(a.uid === user.uid))
  const latest = latestExpenses(liveExpenses, 5)
  // What the other person added since this phone's last visit.
  const lastVisit = useLastVisit()
  const fresh = liveExpenses.filter((e) => isCounted(e) && isNewForMe(e, user.uid, lastVisit))
  const freshAuthor = fresh[0] ? members.get(fresh[0].createdBy) : undefined
  const freshLine =
    fresh.length > 0 && freshAuthor
      ? fresh.length === 1
        ? fill(copy.lastVisit.one, { nome: freshAuthor.displayName })
        : fill(copy.lastVisit.many, { n: fresh.length, nome: freshAuthor.displayName })
      : null
  const month = formatMonth(today).split(' ')[0]
  const previousMonth = formatMonth(sameDayPreviousMonth(today)).split(' ')[0]

  const compared = { mese: previousMonth, importo: formatCents(summary.previousToDateCents) }
  let changeText = fill(copy.home.noComparison, compared)
  if (summary.change !== null) {
    const pct = Math.round(Math.abs(summary.change) * 100)
    const template = pct === 0 ? copy.home.changeSame : summary.change > 0 ? copy.home.changeUp : copy.home.changeDown
    changeText = fill(template, { ...compared, pct })
  }

  return (
    <Screen>
      {greeting ? (
        <h1 className={styles.greeting}>{fill(greeting, { nome: name })}</h1>
      ) : (
        <h1 className="visually-hidden">{copy.nav.home}</h1>
      )}

      <RefusedCard />

      <RefusedWritesCard />

      <section className={`${styles.card} ${styles.hero}`} aria-labelledby="home-total">
        <h2 id="home-total" className={styles.label}>
          {fill(copy.home.monthTotal, { mese: month })}
        </h2>
        {expensesLoaded ? (
          <>
            <p className={`${styles.total} amount`}>
              <CountUp value={summary.totalCents} format={formatCents} />
            </p>
            <p className={styles.change}>{changeText}</p>
            {incoming.totalCents > 0 && (
              <Link to="/altro/ricorrenti" className={styles.incoming}>
                {fill(copy.home.incoming, { importo: formatCents(incoming.totalCents), nomi: incomingNamesText })}
              </Link>
            )}
            {outCents > 0 && (
              <p className={styles.outOfTotals}>{fill(copy.home.outOfTotals, { importo: formatCents(outCents) })}</p>
            )}
            {showSplit && people.length > 1 && summary.totalCents > 0 && (
              <ul className={styles.split} aria-label={copy.home.splitLabel}>
                {people.map((member) => (
                  <li key={member.uid} className={styles.person}>
                    <Avatar member={member} size={24} others={people} />
                    <span>{member.uid === user.uid ? copy.home.you : member.displayName}</span>
                    <span className={`${styles.personAmount} amount`}>
                      {formatCents(summary.byMember.get(member.uid) ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <>
            <Skeleton width="60%" height={44} />
            <Skeleton width="80%" height={22} />
          </>
        )}
      </section>

      <ShortcutButtons />

      <YearRecapCard />

      <MonthRecapCard />

      <BalancesReminderCard />

      <BackupReminderCard />

      <DueCard />

      <CarDeadlinesCard />

      <BudgetBars />

      <section aria-labelledby="home-latest">
        <div className={styles.sectionHeader}>
          <h2 id="home-latest" className={styles.sectionTitle}>
            {copy.home.latest}
          </h2>
          {latest.length > 0 && (
            <Link to="/movimenti" className={styles.seeAll}>
              {copy.home.seeAll}
            </Link>
          )}
        </div>
        {freshLine && (
          <p className={styles.freshLine}>
            <span className={styles.freshDot} aria-hidden="true" />
            {freshLine}
          </p>
        )}
        {!expensesLoaded ? (
          <RowsSkeleton rows={3} />
        ) : latest.length === 0 ? (
          <EmptyState
            icon={<WalletIcon size={48} weight="duotone" />}
            title={copy.home.emptyTitle}
            line={emptyLine}
            headingLevel={3}
            action={<Button onClick={() => open()}>{copy.nav.add}</Button>}
          />
        ) : (
          <ul className={styles.list}>
            {latest.map((expense) => (
              <li key={expense.id}>
                <ExpenseRow expense={expense} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </Screen>
  )
}
