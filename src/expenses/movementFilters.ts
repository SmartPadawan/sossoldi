import type { ReceiptFilter } from '../data/selectors'
import type { PeriodKey } from './periods'

export interface MovementFilters {
  period: PeriodKey
  customFrom: string | null
  customTo: string | null
  categoryIds: string[] | null
  /** Only one subcategory ({ id: null } = without subcategory); set from Analisi. */
  subcategory: { id: string | null } | null
  receipt: ReceiptFilter
  createdBy: string[] | null
}

export const DEFAULT_FILTERS: MovementFilters = {
  period: 'all',
  customFrom: null,
  customTo: null,
  categoryIds: null,
  subcategory: null,
  receipt: 'any',
  createdBy: null,
}

export function countActiveFilters(f: MovementFilters): number {
  return (
    Number(f.period !== 'all') +
    Number(f.categoryIds !== null) +
    Number(f.subcategory !== null) +
    Number(f.receipt !== 'any') +
    Number(f.createdBy !== null)
  )
}
