import { useMemo } from 'react'
import { compareNewestFirst, isCounted } from '../data/selectors'
import type { Expense } from '../data/types'
import { useExpensesWith } from '../data/useExpensesWith'

interface EventExpenses {
  loaded: boolean
  failed: boolean
  /** Confirmed expenses per event id, newest first. */
  byEvent: Map<string, Expense[]>
}

/** Every expense that belongs to an event, of any date, grouped by event. */
export function useEventExpenses(): EventExpenses {
  const { loaded, failed, expenses } = useExpensesWith('eventId')

  const byEvent = useMemo(() => {
    const groups = new Map<string, Expense[]>()
    for (const e of expenses) {
      if (!e.eventId || !isCounted(e)) continue
      groups.set(e.eventId, [...(groups.get(e.eventId) ?? []), e])
    }
    for (const list of groups.values()) list.sort(compareNewestFirst)
    return groups
  }, [expenses])

  return { loaded, failed, byEvent }
}
