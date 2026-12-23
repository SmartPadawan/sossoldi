import type { CarRelation, Category } from '../data/types'
import { normalizeText } from '../lib/text'

/**
 * Which categories have to do with a car: their expenses can be linked to
 * one ("car"), and refuels also carry km and litres ("fuel"). Chosen in
 * Altro › Categorie; until then the name says it.
 */

const FUEL_NAME =
  /(carburant|benzin|gasoli|diesel|rifornim|\bgpl\b|\bmetano\b|colonnin|ricaric\w* (dell )?auto|distributor)/
const CAR_NAME =
  /(\bauto\b|automobil|macchina$|assicurazione e bollo|\bbollo auto|tagliand|\bgomme\b|pneumatic|pedagg|parchegg|telepass|autolavagg|autostrad|\brca\b)/
/** "Autobus", "Lavatrice e macchina…": the words above, but not a car. */
const NOT_CAR = /(autobus|noleggio|car sharing|macchina (del |da |per )?(caffe|cucire))/

function guess(category: Pick<Category, 'name'>): CarRelation | null {
  const name = normalizeText(category.name)
  if (NOT_CAR.test(name)) return null
  if (FUEL_NAME.test(name)) return 'fuel'
  if (CAR_NAME.test(name)) return 'car'
  return null
}

/** The category's own choice, or what its name suggests; null = nothing said (a subcategory follows its main one). */
export function ownCarRelation(category: Pick<Category, 'name' | 'car'>): CarRelation | null {
  return category.car ?? guess(category)
}

export function carRelationOf(main: Category | undefined, sub: Category | undefined): CarRelation {
  return (sub && ownCarRelation(sub)) ?? (main && ownCarRelation(main)) ?? 'none'
}

export function expenseCarRelation(
  expense: { categoryId: string; subcategoryId: string | null },
  categoryById: ReadonlyMap<string, Category>,
): CarRelation {
  const sub = expense.subcategoryId ? categoryById.get(expense.subcategoryId) : undefined
  return carRelationOf(categoryById.get(expense.categoryId), sub)
}
