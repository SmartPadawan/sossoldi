import { copy, fill, pick } from '../copy/it'
import { formatCents } from '../lib/money'
import type { BudgetAlert } from './budget'

export function alertMessage(alert: BudgetAlert): string {
  if (alert.overCents > 0) {
    return fill(pick(copy.budget.exceeded), { categoria: alert.categoryName, importo: formatCents(alert.overCents) })
  }
  return fill(pick(copy.budget.threshold), { categoria: alert.categoryName, pct: alert.pct })
}
