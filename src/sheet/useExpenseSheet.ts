import { createContext, useCallback, useContext } from 'react'
import { useUrlOverlay } from '../hooks/useUrlOverlay'

/** The expense sheet: ?spesa=nuova or ?spesa=<id> on top of the current screen. */
export const SHEET_PARAM = 'spesa'
export const NEW_EXPENSE = 'nuova'

export function useExpenseSheet() {
  const { current, open: openOverlay, close } = useUrlOverlay(SHEET_PARAM)
  const open = useCallback((target: string = NEW_EXPENSE) => openOverlay(target), [openOverlay])
  return { current, open, close }
}

/** Set by AppShell around the screens. */
export const OpenExpenseContext = createContext<(target?: string) => void>(() => undefined)

/** Only opens the sheet: unlike useExpenseSheet, it doesn't redraw at every change of the URL. */
export function useOpenExpense(): (target?: string) => void {
  return useContext(OpenExpenseContext)
}
