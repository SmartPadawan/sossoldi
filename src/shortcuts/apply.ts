import { defaultCarId } from '../cars/draft'
import { FUEL_ENERGIES } from '../cars/fuels'
import { carRelationOf } from '../cars/relation'
import type { Car, Category, ExpenseInput, Shortcut } from '../data/types'

/** How many shortcuts are buttons in Home, and on the app icon (manifest). */
export const HOME_SHORTCUTS = 6
export const ICON_SHORTCUTS = 3

/** Where the shortcut's expense goes, or null when its category is gone. */
export function shortcutTarget(
  shortcut: Pick<Shortcut, 'categoryId' | 'subcategoryId'>,
  categoryById: ReadonlyMap<string, Category>,
): { main: Category; sub: Category | undefined } | null {
  const main = categoryById.get(shortcut.categoryId)
  if (!main || main.parentId !== null) return null
  const sub = shortcut.subcategoryId ? categoryById.get(shortcut.subcategoryId) : undefined
  return { main, sub: sub?.parentId === main.id ? sub : undefined }
}

/** The icon shown for a shortcut (Home, list): its own, else its subcategory's or category's. */
export function shortcutIcon(
  shortcut: Pick<Shortcut, 'icon'>,
  target: ReturnType<typeof shortcutTarget>,
): string | undefined {
  return shortcut.icon ?? target?.sub?.icon ?? target?.main.icon
}

/**
 * The expense a shortcut saves right away, dated today, or null when it
 * needs the form: no amount, or a category that no longer exists.
 */
export function shortcutExpense(
  shortcut: Shortcut,
  categoryById: ReadonlyMap<string, Category>,
  today: string,
  cars: readonly Car[] = [],
): ExpenseInput | null {
  const target = shortcutTarget(shortcut, categoryById)
  if (shortcut.amountCents === null || !target) return null
  // Like the form: a car expense goes to the house's only car.
  const relation = carRelationOf(target.main, target.sub)
  const car = cars.find((c) => c.id === defaultCarId(relation, cars))
  return {
    title: shortcut.title,
    amountCents: shortcut.amountCents,
    date: today,
    categoryId: target.main.id,
    subcategoryId: target.sub?.id ?? null,
    note: shortcut.note,
    eventId: null,
    // A 730 category: undecided, as for an expense saved without answering.
    deductible: null,
    warrantyUntil: null,
    carId: car?.id ?? null,
    odometerKm: null,
    // Km and litres still to write: the car's page asks for them.
    refuel: car && relation === 'fuel' ? { energy: FUEL_ENERGIES[car.fuel][0], quantity: null, full: true } : null,
    carDeadline: null,
  }
}
