import { getDocs, query, where } from 'firebase/firestore'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { toExpense } from '../data/convert'
import { useData } from '../data/data-context'
import { onExpenseEvent } from '../data/events'
import { expensesCol } from '../data/refs'
import type { Expense } from '../data/types'
import { addDaysYmd, type Ymd } from '../lib/dates'

/**
 * Expenses older than the live window, per date range, kept for the session:
 * going back to a period already seen costs no reads. Local writes patch them.
 */
const cache = new Map<string, Expense[]>()
const inflight = new Map<string, Promise<Expense[]>>()

function fetchOlder(from: Ymd, to: Ymd): Promise<Expense[]> {
  const key = `${from}|${to}`
  const known = cache.get(key)
  if (known) return Promise.resolve(known)
  let running = inflight.get(key)
  if (!running) {
    running = getDocs(query(expensesCol(), where('date', '>=', from), where('date', '<=', to)))
      .then((snap) => {
        const list = snap.docs.map(toExpense).filter((e): e is Expense => e !== null)
        cache.set(key, list)
        return list
      })
      .finally(() => inflight.delete(key))
    inflight.set(key, running)
  }
  return running
}

// Keep cached ranges in step with edits made on this phone.
onExpenseEvent((event) => {
  for (const [key, list] of cache) {
    const [from, to] = key.split('|')
    const others = list.filter((e) => e.id !== (event.type === 'saved' ? event.expense.id : event.id))
    const inRange = event.type === 'saved' && event.expense.date >= from && event.expense.date <= to
    cache.set(key, inRange ? [...others, event.expense] : others)
  }
})

export type RangeStatus = 'loading' | 'ready' | 'error'

interface Loaded {
  key: string
  status: RangeStatus
  expenses: Expense[]
}

/**
 * Every expense (any status) dated from..to: the live listener for recent
 * dates, one query for the older part.
 */
export function useRangeExpenses(from: Ymd, to: Ymd): { expenses: Expense[]; status: RangeStatus; retry: () => void } {
  const { liveExpenses, liveFrom, expensesLoaded } = useData()
  const needsOlder = from < liveFrom
  // The older part ends where the live window starts (or at "to").
  const dayBeforeLive = addDaysYmd(liveFrom, -1)
  const olderTo = to < dayBeforeLive ? to : dayBeforeLive
  const key = `${from}|${olderTo}`
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [version, setVersion] = useState(0)

  useEffect(() => onExpenseEvent(() => setVersion((v) => v + 1)), [])

  useEffect(() => {
    if (!needsOlder) return
    let active = true
    fetchOlder(from, olderTo)
      .then((expenses) => active && setLoaded({ key, status: 'ready', expenses }))
      .catch((error: unknown) => {
        console.warn('Could not load expenses for the period', error)
        if (active) setLoaded({ key, status: 'error', expenses: [] })
      })
    return () => {
      active = false
    }
  }, [needsOlder, from, olderTo, key, attempt])

  const older = needsOlder && loaded?.key === key ? loaded : null
  const expenses = useMemo(() => {
    const recent = liveExpenses.filter((e) => e.date >= from && e.date <= to)
    if (!needsOlder) return recent
    // Re-read the cache: local edits may have patched it (version).
    void version
    // While a new period loads, the previous result stays on screen (dimmed).
    const olderList = cache.get(key) ?? loaded?.expenses ?? []
    const ids = new Set(recent.map((e) => e.id))
    return [...recent, ...olderList.filter((e) => !ids.has(e.id) && e.date >= from && e.date <= to)]
  }, [liveExpenses, from, to, needsOlder, key, loaded, version])

  let status: RangeStatus = expensesLoaded ? 'ready' : 'loading'
  if (needsOlder && status === 'ready') status = older?.status ?? 'loading'

  const retry = useCallback(() => setAttempt((a) => a + 1), [])
  return { expenses, status, retry }
}
