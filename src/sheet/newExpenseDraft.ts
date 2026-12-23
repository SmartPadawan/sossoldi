import type { CarDeadline } from '../data/types'

/**
 * What a new expense sheet starts with, when it doesn't start empty:
 * "Duplica" copies an expense, "Condividi con So'ssoldi" brings a photo.
 * Set right before opening the sheet and read once by the form.
 */
export interface NewExpenseDraft {
  title?: string
  amountCents?: number
  categoryId?: string
  subcategoryId?: string | null
  note?: string
  eventId?: string | null
  carId?: string | null
  /** "Segna" on a car's deadline. */
  carDeadline?: CarDeadline
  /** A receipt photo shared from another app. */
  photo?: File
}

let draft: NewExpenseDraft | null = null

export function setNewExpenseDraft(next: NewExpenseDraft): void {
  draft = next
}

/** The draft for the sheet being opened (pure: safe in a state initializer). */
export function peekNewExpenseDraft(): NewExpenseDraft | null {
  return draft
}

/** Called once the form has taken the draft: later sheets start empty again. */
export function clearNewExpenseDraft(): void {
  draft = null
}
