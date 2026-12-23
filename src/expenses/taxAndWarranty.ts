import type { Category, CategorySpecial } from '../data/types'
import { addMonthsYmd } from '../lib/dates'

/**
 * Categories can make their expenses tax-deductible (730: health, bonus
 * mobili, ristrutturazione…) or worth tracking under warranty: chosen in
 * Altro › Categorie. Both need the receipt photo.
 */

/**
 * Seeded categories that nobody configured yet (ids in src/data/seed.ts):
 * health is deductible, technology and furniture have a warranty.
 */
const SEED_DEFAULTS: Record<string, CategorySpecial> = {
  salute: 'deductible',
  'casa-tecnologia': 'warranty',
  'casa-arredamento': 'warranty',
}

/** Legal warranty for consumer goods in the EU: two years. */
export const WARRANTY_MONTHS = 24

/** The category's own choice; null = not chosen (a subcategory follows its main one). */
export function ownSpecial(category: Category): CategorySpecial | null {
  return category.special ?? SEED_DEFAULTS[category.id] ?? null
}

/** What an expense in this category (and subcategory) can have. */
export function specialOf(main: Category | undefined, sub: Category | undefined): CategorySpecial {
  return (sub && ownSpecial(sub)) ?? (main && ownSpecial(main)) ?? 'none'
}

export function defaultWarrantyUntil(purchaseDate: string): string {
  return addMonthsYmd(purchaseDate, WARRANTY_MONTHS)
}

export type SaveCheck = 'ok' | 'askDeductible' | 'deductibleNeedsReceipt' | 'warrantyNeedsReceipt'

/**
 * What stops (or questions) a save: a deductible expense or one under
 * warranty needs the receipt; an expense of a deductible category that
 * nobody marked gets a "sure it isn't?" first.
 */
export function checkSave(input: {
  special: CategorySpecial
  deductible: boolean | null
  warrantyUntil: string | null
  hasReceipt: boolean
}): SaveCheck {
  if (input.deductible === true && !input.hasReceipt) return 'deductibleNeedsReceipt'
  if (input.warrantyUntil !== null && !input.hasReceipt) return 'warrantyNeedsReceipt'
  if (input.special === 'deductible' && input.deductible === null) return 'askDeductible'
  return 'ok'
}
