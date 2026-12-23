import { useCallback } from 'react'
import { useUrlOverlay } from '../hooks/useUrlOverlay'

/** The expense sheet: ?spesa=nuova or ?spesa=<id> on top of the current screen. */
export const SHEET_PARAM = 'spesa'
export const NEW_EXPENSE = 'nuova'

export function useExpenseSheet() {
  const { current, open: openOverlay, close } = useUrlOverlay(SHEET_PARAM)
  const open = useCallback((target: string = NEW_EXPENSE) => openOverlay(target), [openOverlay])
  return { current, open, close }
}
