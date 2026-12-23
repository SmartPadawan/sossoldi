import { useCallback } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { createExpense, newExpenseId, undoNewExpense } from '../data/expenses'
import type { Shortcut } from '../data/types'
import { formatCents } from '../lib/money'
import { setNewExpenseDraft } from '../sheet/newExpenseDraft'
import { NEW_EXPENSE, useExpenseSheet } from '../sheet/useExpenseSheet'
import { shortcutExpense, shortcutTarget } from './apply'

const UNDO_MS = 9000

/**
 * Uses a shortcut: with an amount the expense is saved at once (with
 * "Annulla"); without one, the new expense sheet opens already filled in
 * (`openForm`: on the current screen by default).
 */
export function useApplyShortcut() {
  const user = useCurrentUser()
  const { showToast } = useToast()
  const { open } = useExpenseSheet()
  const { categoryById, today, cars } = useData()

  return useCallback(
    (shortcut: Shortcut, openForm: () => void = () => open(NEW_EXPENSE)) => {
      const input = shortcutExpense(shortcut, categoryById, today, cars)
      if (!input) {
        const target = shortcutTarget(shortcut, categoryById)
        setNewExpenseDraft({
          title: shortcut.title,
          amountCents: shortcut.amountCents ?? undefined,
          categoryId: target?.main.id,
          subcategoryId: target?.sub?.id ?? null,
          note: shortcut.note,
        })
        openForm()
        return
      }
      const rejected = (error: unknown) => {
        console.warn('Write rejected', error)
        showToast(copy.expense.rejected, 'error')
      }
      const id = newExpenseId()
      createExpense(id, input, user.uid, { type: 'keep' }).catch(rejected)
      navigator.vibrate?.(30)
      showToast(fill(copy.shortcuts.added, { nome: input.title, importo: formatCents(input.amountCents) }), 'success', {
        label: copy.expense.undo,
        // One tap is enough to save: more time to notice a wrong one.
        durationMs: UNDO_MS,
        onAction: () => void undoNewExpense(id).catch(rejected),
      })
    },
    [categoryById, today, cars, open, showToast, user.uid],
  )
}
