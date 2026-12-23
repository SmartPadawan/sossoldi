import { useCallback } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { useToast } from '../components/toast-context'
import { copy, fill, pick } from '../copy/it'
import { restoreOccurrence, skipOccurrence } from '../data/expenses'
import { deleteWithUndo } from '../data/pendingDeletes'
import type { Expense } from '../data/types'
import { setNewExpenseDraft } from '../sheet/newExpenseDraft'
import { NEW_EXPENSE, useExpenseSheet } from '../sheet/useExpenseSheet'

/** Actions shared by the expense sheet, the long-press menu and "Da confermare". */
export function useExpenseActions() {
  const user = useCurrentUser()
  const { showToast } = useToast()
  const { open } = useExpenseSheet()

  const rejected = useCallback(
    (error: unknown) => {
      console.warn('Write rejected', error)
      showToast(copy.expense.rejected, 'error')
    },
    [showToast],
  )

  /** Gone at once, really deleted a few seconds later unless "Annulla". */
  const remove = useCallback(
    (expense: Expense) => {
      const undo = deleteWithUndo(expense, rejected)
      showToast(pick(copy.expense.deleted), 'info', { label: copy.expense.undo, onAction: undo })
    },
    [rejected, showToast],
  )

  /** Several at once (selection in Movimenti): one toast, one "Annulla" for all. */
  const removeMany = useCallback(
    (expenses: Expense[]) => {
      if (expenses.length === 0) return
      const undos = expenses.map((expense) => deleteWithUndo(expense, rejected))
      const message =
        expenses.length === 1 ? copy.selection.deletedOne : fill(pick(copy.selection.deleted), { n: expenses.length })
      showToast(message, 'info', { label: copy.expense.undo, onAction: () => undos.forEach((undo) => undo()) })
    },
    [rejected, showToast],
  )

  /** "Salta" on a recurring occurrence, with "Annulla" (back to pending). */
  const skip = useCallback(
    (expense: Expense) => {
      skipOccurrence(expense, user.uid).catch(rejected)
      showToast(copy.recurring.skipped, 'info', {
        label: copy.expense.undo,
        onAction: () => void restoreOccurrence(expense, user.uid).catch(rejected),
      })
    },
    [rejected, showToast, user.uid],
  )

  /** A new expense sheet with the same data, dated today. */
  const duplicate = useCallback(
    (expense: Expense) => {
      setNewExpenseDraft({
        title: expense.title,
        amountCents: expense.amountCents,
        categoryId: expense.categoryId,
        subcategoryId: expense.subcategoryId,
        note: expense.note,
        eventId: expense.eventId,
        // Not the km and litres: a new refuel has its own.
        carId: expense.carId ?? undefined,
      })
      open(NEW_EXPENSE)
    },
    [open],
  )

  return { remove, removeMany, skip, duplicate }
}
