import { formatCentsRounded } from '../../lib/money'

const PERCENT_WHOLE = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 })
const PERCENT_ONE = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 1 })

/** 0.4567 → "46", 0.034 → "3,4" (a decimal only under 10%). */
export function formatShare(share: number): string {
  const pct = share * 100
  if (pct > 0 && pct < 0.1) return '<0,1'
  return (pct < 10 ? PERCENT_ONE : PERCENT_WHOLE).format(pct)
}

/** Axis ticks: "0 €", "250 €", "1.500 €". */
export function formatTick(cents: number): string {
  return formatCentsRounded(cents)
}
