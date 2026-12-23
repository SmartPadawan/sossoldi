import { getDocs, onSnapshot, query, where } from 'firebase/firestore'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { useOnline } from '../hooks/useOnline'
import { useToday } from '../hooks/useToday'
import { liveWindowStart } from '../lib/dates'
import { bootstrapHousehold } from './bootstrap'
import { toBalances, toCar, toCategory, toEvent, toExpense, toMember, toRecurring, toShortcut } from './convert'
import { DataContext } from './data-context'
import { useHiddenExpenseIds } from './pendingDeletes'
import { outOfTotalsIds } from './selectors'
import { balancesCol, carsCol, categoriesCol, eventsCol, expensesCol, membersCol, recurringCol, shortcutsCol } from './refs'
import type { Car, Category, Expense, Member, Recurring, Shortcut, SpendingEvent, YearEndBalances } from './types'

function byOrder(a: Category, b: Category): number {
  return a.order - b.order || a.name.localeCompare(b.name, 'it')
}

export function DataProvider({ children }: { children: ReactNode }) {
  const user = useCurrentUser()
  const online = useOnline()
  const today = useToday()
  const liveFrom = liveWindowStart(today)

  const [categories, setCategories] = useState<Category[]>([])
  const [categoriesKnown, setCategoriesKnown] = useState(false)
  const [members, setMembers] = useState<Map<string, Member>>(new Map())
  // Tagged with the window start: a new window means "not loaded yet".
  const [live, setLive] = useState<{ from: string; expenses: Expense[] } | null>(null)
  const expensesLoaded = live?.from === liveFrom
  const liveExpenses = useMemo(() => (expensesLoaded && live ? live.expenses : []), [expensesLoaded, live])
  const [recurring, setRecurring] = useState<Recurring[] | null>(null)
  const [pending, setPending] = useState<Expense[]>([])
  const bootstrapped = useRef(false)

  const loadMembers = useCallback(async () => {
    try {
      const snap = await getDocs(membersCol())
      const next = new Map<string, Member>()
      for (const d of snap.docs) {
        const member = toMember(d)
        if (member) next.set(member.uid, member)
      }
      setMembers(next)
    } catch (error) {
      console.warn('Could not load members', error)
    }
  }, [])

  // First-run setup (household, profile, seed), as soon as we are online.
  useEffect(() => {
    if (!online || bootstrapped.current) return
    bootstrapped.current = true
    bootstrapHousehold(user)
      .then(loadMembers)
      .catch((error: unknown) => {
        bootstrapped.current = false
        console.warn('Bootstrap failed, will retry when online', error)
      })
  }, [online, user, loadMembers])

  useEffect(() => {
    // Async fetch: state is set when Firestore answers, not synchronously.
    // oxlint-disable-next-line react/set-state-in-effect
    void loadMembers()
  }, [loadMembers])

  // Live: categories.
  useEffect(
    () =>
      onSnapshot(
        categoriesCol(),
        (snap) => {
          const list = snap.docs.map(toCategory).filter((c): c is Category => c !== null)
          setCategories(list.sort(byOrder))
          // An empty result from the cache on the very first run means "unknown".
          if (!snap.metadata.fromCache || list.length > 0) setCategoriesKnown(true)
        },
        (error) => console.warn('Categories listener failed', error),
      ),
    [],
  )

  // Live: expenses of the current and previous month (and at least 60 days).
  useEffect(
    () =>
      onSnapshot(
      query(expensesCol(), where('date', '>=', liveFrom)),
      { includeMetadataChanges: true },
      (snap) => {
        setLive({ from: liveFrom, expenses: snap.docs.map(toExpense).filter((e): e is Expense => e !== null) })
      },
      (error) => console.warn('Expenses listener failed', error),
    ),
    [liveFrom],
  )

  // Live: recurring expenses (a handful of documents).
  useEffect(
    () =>
      onSnapshot(
        recurringCol(),
        { includeMetadataChanges: true },
        (snap) => {
          const list = snap.docs.map(toRecurring).filter((r): r is Recurring => r !== null)
          setRecurring(list.sort((a, b) => a.title.localeCompare(b.title, 'it')))
        },
        (error) => console.warn('Recurring listener failed', error),
      ),
    [],
  )

  // Live: occurrences to confirm, whatever their date (only a few at a time).
  useEffect(
    () =>
      onSnapshot(
        query(expensesCol(), where('status', '==', 'pending')),
        { includeMetadataChanges: true },
        (snap) => setPending(snap.docs.map(toExpense).filter((e): e is Expense => e !== null)),
        (error) => console.warn('Pending listener failed', error),
      ),
    [],
  )

  // Live: events (a few names).
  const [loadedEvents, setEvents] = useState<SpendingEvent[] | null>(null)
  useEffect(
    () =>
      onSnapshot(
        eventsCol(),
        (snap) => {
          const list = snap.docs.map(toEvent).filter((e): e is SpendingEvent => e !== null)
          setEvents(list.sort((a, b) => (b.createdAt?.getTime() ?? Infinity) - (a.createdAt?.getTime() ?? Infinity)))
        },
        (error) => console.warn('Events listener failed', error),
      ),
    [],
  )

  // Live: shortcuts (a handful of ready-made expenses).
  const [shortcuts, setShortcuts] = useState<Shortcut[] | null>(null)
  useEffect(
    () =>
      onSnapshot(
        shortcutsCol(),
        (snap) => {
          const list = snap.docs.map(toShortcut).filter((s): s is Shortcut => s !== null)
          setShortcuts(list.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'it')))
        },
        (error) => console.warn('Shortcuts listener failed', error),
      ),
    [],
  )

  // Live: balances at 31 December (one small document per year).
  const [balances, setBalances] = useState<YearEndBalances[] | null>(null)
  useEffect(
    () =>
      onSnapshot(
        balancesCol(),
        (snap) => setBalances(snap.docs.map(toBalances).filter((b): b is YearEndBalances => b !== null)),
        (error) => console.warn('Balances listener failed', error),
      ),
    [],
  )

  // Live: cars (one or two documents).
  const [cars, setCars] = useState<Car[] | null>(null)
  useEffect(
    () =>
      onSnapshot(
        carsCol(),
        (snap) => {
          const list = snap.docs.map(toCar).filter((c): c is Car => c !== null)
          setCars(list.sort((a, b) => a.name.localeCompare(b.name, 'it')))
        },
        (error) => console.warn('Cars listener failed', error),
      ),
    [],
  )

  // Someone we don't know yet (the other phone's first login): refresh members.
  const unknownAuthor = liveExpenses.some((e) => !members.has(e.createdBy))
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (unknownAuthor && online) void loadMembers()
  }, [unknownAuthor, online, loadMembers])

  // Deleted a moment ago with "Annulla" still on screen: already gone for the UI.
  const hidden = useHiddenExpenseIds()

  const value = useMemo(() => {
    const events = loadedEvents ?? []
    const visible = (list: Expense[]) => (hidden.size === 0 ? list : list.filter((e) => !hidden.has(e.id)))
    const categoryById = new Map(categories.map((c) => [c.id, c]))
    const mainCategories = categories.filter((c) => c.parentId === null)
    const subs = new Map<string, Category[]>()
    for (const c of categories) {
      if (c.parentId) subs.set(c.parentId, [...(subs.get(c.parentId) ?? []), c])
    }
    return {
      today,
      ready: categoriesKnown,
      needsNetwork: !categoriesKnown && !online,
      categories,
      categoryById,
      mainCategories,
      subcategoriesOf: (parentId: string) => subs.get(parentId) ?? [],
      outOfTotals: outOfTotalsIds(categories),
      members,
      me: members.get(user.uid) ?? null,
      refreshMembers: () => void loadMembers(),
      liveExpenses: visible(liveExpenses),
      liveFrom,
      expensesLoaded,
      recurring: recurring ?? [],
      recurringLoaded: recurring !== null,
      pendingExpenses: visible(pending),
      events,
      eventsLoaded: loadedEvents !== null,
      eventById: new Map(events.map((e) => [e.id, e])),
      shortcuts: shortcuts ?? [],
      shortcutsLoaded: shortcuts !== null,
      balancesByYear: new Map((balances ?? []).map((b) => [b.year, b])),
      balancesLoaded: balances !== null,
      cars: cars ?? [],
      carsLoaded: cars !== null,
    }
  }, [
    today,
    categoriesKnown,
    online,
    categories,
    members,
    user.uid,
    liveExpenses,
    liveFrom,
    expensesLoaded,
    loadMembers,
    recurring,
    pending,
    hidden,
    loadedEvents,
    shortcuts,
    balances,
    cars,
  ])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
