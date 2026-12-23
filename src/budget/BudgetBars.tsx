import { WarningIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import type { CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router'
import { CategoryIcon } from '../categories/CategoryIcon'
import { copy, fill } from '../copy/it'
import { useData, useLiveExpenses } from '../data/data-context'
import { inTotals } from '../data/selectors'
import { DEFAULT_FILTERS, type MovementFilters } from '../expenses/movementFilters'
import { formatCents } from '../lib/money'
import { budgetLines } from './budget'
import styles from './BudgetBars.module.css'

/** Home: one bar per main category with a budget, most used first. No budgets: no section at all. */
export function BudgetBars() {
  const { categories, today, outOfTotals } = useData()
  const { liveExpenses, expensesLoaded } = useLiveExpenses()
  const navigate = useNavigate()
  const lines = budgetLines(categories, inTotals(liveExpenses, outOfTotals), today)
  if (!expensesLoaded || lines.length === 0) return null

  return (
    <section aria-labelledby="home-budget">
      <div className={styles.header}>
        <h2 id="home-budget" className={styles.title}>
          {copy.budgetHome.title}
        </h2>
        <Link to="/altro/categorie" className={styles.manage}>
          {copy.budgetHome.manage}
        </Link>
      </div>
      <ul className={styles.list}>
        {lines.map(({ category, spentCents, budgetCents, ratio, state }) => {
          const pct = Math.round(ratio * 100)
          const filters: MovementFilters = { ...DEFAULT_FILTERS, period: 'thisMonth', categoryIds: [category.id] }
          return (
            <li key={category.id}>
              <button
                type="button"
                className={styles.line}
                onClick={() => void navigate('/movimenti', { state: { filters } })}
              >
                <CategoryIcon icon={category.icon} color={category.color} size={36} />
                <span className={styles.body}>
                  <span className={styles.top}>
                    <span className={styles.name}>{category.name}</span>
                    <span className={`${styles.pct} ${styles[state]}`}>
                      {state === 'warning' && <WarningIcon size={14} weight="bold" aria-hidden="true" />}
                      {state === 'over' && <WarningOctagonIcon size={14} weight="bold" aria-hidden="true" />}
                      {pct}%
                    </span>
                  </span>
                  <span
                    className={styles.track}
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(pct, 100)}
                    aria-valuetext={state === 'ok' ? `${pct}%` : `${pct}%, ${copy.budgetHome.stateLabel[state]}`}
                    aria-label={category.name}
                  >
                    <span
                      className={`${styles.fill} ${styles[`fill-${state}`]}`}
                      style={{ '--fill': `${Math.min(ratio, 1) * 100}%` } as CSSProperties}
                    />
                  </span>
                  <span className={styles.amounts}>
                    <span className="amount">
                      {fill(copy.budgetHome.spentOf, { speso: formatCents(spentCents), budget: formatCents(budgetCents) })}
                    </span>
                    <span>
                      {spentCents > budgetCents
                        ? fill(copy.budgetHome.over, { importo: formatCents(spentCents - budgetCents) })
                        : fill(copy.budgetHome.left, { importo: formatCents(budgetCents - spentCents) })}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
