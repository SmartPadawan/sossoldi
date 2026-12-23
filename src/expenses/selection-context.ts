import { createContext, useContext } from 'react'

/** Several expenses selected in Movimenti (long press › "Seleziona"). */
export interface Selection {
  active: boolean
  selected: ReadonlySet<string>
  /** Enters selection mode with this expense selected. */
  start: (id: string) => void
  toggle: (id: string) => void
}

export const SelectionContext = createContext<Selection | null>(null)

/** null outside a list that supports selection (Home, Eventi…). */
export function useSelection(): Selection | null {
  return useContext(SelectionContext)
}
