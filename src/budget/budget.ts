import { monthStart, nextMonthStart, type Ymd } from '../lib/dates'
import { isCounted } from '../data/selectors'
import type { Category, Expense } from '../data/types'

export type BudgetState = 'ok' | 'warning' | 'over'

export interface BudgetLine {
  category: Category
  spentCents: number
  budgetCents: number
  /** 0.8 = 80% */
  ratio: number
  state: BudgetState
}

/** Confirmed spending of the month containing `day`, per main category. */
export function spentByCategory(expenses: Expense[], day: Ymd): Map<string, number> {
  const from = monthStart(day)
  const to = nextMonthStart(day)
  const totals = new Map<string, number>()
  for (const e of expenses) {
    if (!isCounted(e) || e.date < from || e.date >= to) continue
    totals.set(e.categoryId, (totals.get(e.categoryId) ?? 0) + e.amountCents)
  }
  return totals
}

/** Normal, warning (a threshold passed) or over (beyond 100%). */
export function budgetState(ratio: number, thresholds: number[]): BudgetState {
  if (ratio > 1) return 'over'
  return thresholds.some((t) => ratio * 100 >= t) ? 'warning' : 'ok'
}

/** Main categories with a budget, most used first. */
export function budgetLines(categories: Category[], expenses: Expense[], today: Ymd): BudgetLine[] {
  const spent = spentByCategory(expenses, today)
  return categories
    .filter((c) => c.parentId === null && c.budgetMonthlyCents)
    .map((category) => {
      const budgetCents = category.budgetMonthlyCents!
      const spentCents = spent.get(category.id) ?? 0
      const ratio = spentCents / budgetCents
      return { category, spentCents, budgetCents, ratio, state: budgetState(ratio, category.alertThresholds) }
    })
    .sort((a, b) => b.ratio - a.ratio || a.category.order - b.category.order)
}

export interface BudgetAlert {
  categoryId: string
  categoryName: string
  /** Highest threshold just passed (percent). */
  threshold: number
  /** Current usage, percent (rounded). */
  pct: number
  /** Cents beyond the budget (0 if not over). */
  overCents: number
  month: string
}

/**
 * Thresholds a change makes the current month pass: compares the month's
 * spending before and after (only the highest passed threshold per category).
 */
export function budgetAlerts(
  categories: Category[],
  before: Expense[],
  after: Expense[],
  today: Ymd,
): BudgetAlert[] {
  const was = spentByCategory(before, today)
  const now = spentByCategory(after, today)
  const alerts: BudgetAlert[] = []
  for (const category of categories) {
    const budget = category.budgetMonthlyCents
    if (category.parentId !== null || !budget) continue
    const beforePct = ((was.get(category.id) ?? 0) / budget) * 100
    const spent = now.get(category.id) ?? 0
    const afterPct = (spent / budget) * 100
    const passed = category.alertThresholds.filter((t) => beforePct < t && afterPct >= t)
    if (passed.length === 0) continue
    alerts.push({
      categoryId: category.id,
      categoryName: category.name,
      threshold: Math.max(...passed),
      pct: Math.round(afterPct),
      overCents: Math.max(0, spent - budget),
      month: today.slice(0, 7),
    })
  }
  return alerts
}

// ---- once per category, per threshold, per month, per device --------------

const SEEN_PREFIX = 'sossoldi:budget-alert:'

function seenKey(alert: BudgetAlert): string {
  return `${SEEN_PREFIX}${alert.month}:${alert.categoryId}:${alert.threshold}`
}

/** Keeps only alerts not yet shown on this device, and marks them as shown. */
export function takeUnseenAlerts(alerts: BudgetAlert[], storage: Pick<Storage, 'getItem' | 'setItem'> | null): BudgetAlert[] {
  return alerts.filter((alert) => {
    try {
      if (!storage) return true
      if (storage.getItem(seenKey(alert))) return false
      storage.setItem(seenKey(alert), '1')
      return true
    } catch {
      return true
    }
  })
}

export function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}
