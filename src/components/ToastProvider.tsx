import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon } from '@phosphor-icons/react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ToastContext, type ToastAction, type ToastTone } from './toast-context'
import styles from './Toast.module.css'

interface ToastItem {
  id: number
  message: string
  tone: ToastTone
  action?: ToastAction
}

const DURATION_MS = 3200
const WARNING_MS = 5000
/** Long enough to read and reach "Annulla". */
const ACTION_MS = 6000
let nextId = 1

const ICONS = { info: InfoIcon, success: CheckCircleIcon, warning: WarningIcon, error: WarningCircleIcon }

/** Short messages at the bottom of the screen, one at a time. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ToastItem[]>([])
  const current = queue[0]

  const showToast = useCallback((message: string, tone: ToastTone = 'info', action?: ToastAction) => {
    setQueue((q) => [...q, { id: nextId++, message, tone, action }])
  }, [])

  useEffect(() => {
    if (!current) return
    const duration = current.action ? (current.action.durationMs ?? ACTION_MS) : current.tone === 'warning' ? WARNING_MS : DURATION_MS
    const timer = setTimeout(() => setQueue((q) => q.slice(1)), duration)
    return () => clearTimeout(timer)
  }, [current])

  const value = useMemo(() => ({ showToast }), [showToast])
  const Icon = current ? ICONS[current.tone] : null

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div aria-live="polite" role="status">
        {current && Icon && (
          <div
            key={current.id}
            className={`${styles.toast} ${current.tone === 'warning' ? styles.warning : ''}`}
            onClick={() => setQueue((q) => q.slice(1))}
          >
            <Icon size={22} weight="fill" aria-hidden="true" />
            <p className={styles.message}>{current.message}</p>
            {current.action && (
              <button
                type="button"
                className={styles.action}
                onClick={(event) => {
                  event.stopPropagation()
                  current.action?.onAction()
                  setQueue((q) => q.slice(1))
                }}
              >
                {current.action.label}
              </button>
            )}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
