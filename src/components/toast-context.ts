import { createContext, useContext } from 'react'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

/** A button in the toast (e.g. "Annulla"); the toast then stays up longer. */
export interface ToastAction {
  label: string
  onAction: () => void
  /** How long it stays; 6 seconds by default. */
  durationMs?: number
}

export interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone, action?: ToastAction) => void
}

export const ToastContext = createContext<ToastContextValue>({ showToast: () => {} })

export function useToast(): ToastContextValue {
  return useContext(ToastContext)
}
