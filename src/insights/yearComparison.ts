import { copy, fill } from '../copy/it'
import { formatCents } from '../lib/money'
import type { YearRecap } from './yearRecap'

/** "+6% rispetto al 2025 (12.345,00 €)", or why there is no comparison. */
export function yearComparison(recap: YearRecap): string {
  const anno = recap.year - 1
  if (!recap.previous || recap.previous.totalCents <= 0) return fill(copy.yearRecap.noComparison, { anno })
  if (!recap.previous.complete) return fill(copy.yearRecap.partialComparison, { anno })
  const before = recap.previous.totalCents
  const change = Math.round(((recap.totalCents - before) / before) * 100)
  const texts = recap.ongoing
    ? { up: copy.yearRecap.upSoFar, down: copy.yearRecap.downSoFar, same: copy.yearRecap.sameSoFar }
    : copy.yearRecap
  const template = change === 0 ? texts.same : change > 0 ? texts.up : texts.down
  return fill(template, { pct: Math.abs(change), anno, importo: formatCents(before) })
}
