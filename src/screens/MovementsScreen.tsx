import { FunnelSimpleIcon, MagnifyingGlassIcon, ReceiptIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useCurrentUser } from '../auth/auth-context'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { RowsSkeleton } from '../components/Skeleton'
import { copy, fill } from '../copy/it'
import { updateExpenses, type BulkChange } from '../data/bulk'
import { useData, useLiveExpenses } from '../data/data-context'
import { searchSuggestions } from '../data/search'
import { compareNewestFirst, filterExpenses, groupByDay, sumCents } from '../data/selectors'
import { BulkEditSheet } from '../expenses/BulkEditSheet'
import { ExpenseRow } from '../expenses/ExpenseRow'
import { SelectionBar } from '../expenses/SelectionBar'
import { SelectionContext, type Selection } from '../expenses/selection-context'
import { useExpenseActions } from '../expenses/useExpenseActions'
import { useToast } from '../components/toast-context'
import { FiltersSheet } from '../expenses/FiltersSheet'
import { countActiveFilters, DEFAULT_FILTERS, type MovementFilters } from '../expenses/movementFilters'
import { periodRange } from '../expenses/periods'
import { useAllExpenses } from '../history/useAllExpenses'
import { usePick } from '../hooks/usePick'
import { useUrlOverlay } from '../hooks/useUrlOverlay'
import { formatDayHeading, formatMonth } from '../lib/dates'
import { formatCents } from '../lib/money'
import styles from './MovementsScreen.module.css'

/** Rows drawn at first, and added when the end gets close. */
const PAGE_ROWS = 60

export function MovementsScreen() {
  const user = useCurrentUser()
  const { today, categoryById, eventById, outOfTotals, cars } = useData()
  const { expensesLoaded } = useLiveExpenses()
  const { showToast } = useToast()
  const { removeMany } = useExpenseActions()
  const location = useLocation()
  // Other screens (Home budget bars, later Analisi) can open Movimenti pre-filtered.
  const [filters, setFilters] = useState<MovementFilters>(
    () => (location.state as { filters?: MovementFilters } | null)?.filters ?? DEFAULT_FILTERS,
  )
  const [search, setSearch] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const searchInput = useRef<HTMLInputElement>(null)
  const filtersOverlay = useUrlOverlay('filtri')
  const emptyLine = usePick(copy.movements.empty)
  const emptyFilteredLine = usePick(copy.movements.emptyFiltered)

  const range = periodRange(filters.period, today, { from: filters.customFrom, to: filters.customTo })
  const { expenses, status, loadedFrom, retry } = useAllExpenses(range.from)

  // Everything that matches, of any age: the search answers at once.
  const deferredSearch = useDeferredValue(search)
  const visible = useMemo(
    () =>
      filterExpenses(expenses, {
        from: range.from,
        to: range.to,
        categoryIds: filters.categoryIds,
        subcategory: filters.subcategory,
        receipt: filters.receipt,
        createdBy: filters.createdBy,
        search: deferredSearch,
      }).sort(compareNewestFirst),
    [expenses, range.from, range.to, filters, deferredSearch],
  )

  // On screen a bit at a time: thousands of rows would slow the phone down.
  const listKey = JSON.stringify([range, filters, deferredSearch])
  const [paging, setPaging] = useState({ key: listKey, rows: PAGE_ROWS })
  const rows = paging.key === listKey ? paging.rows : PAGE_ROWS
  const groups = useMemo(() => {
    // Up to the end of a day, or its total would be wrong.
    let end = rows
    while (end < visible.length && visible[end].date === visible[end - 1].date) end += 1
    return groupByDay(visible.slice(0, end), outOfTotals)
  }, [visible, rows, outOfTotals])
  const allShown = rows >= visible.length

  // Selection mode: in the URL, so Android's back gesture leaves it.
  const selectionOverlay = useUrlOverlay('selezione')
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [bulkEdit, setBulkEdit] = useState<'category' | 'event' | 'car' | null>(null)
  const selecting = selectionOverlay.current !== null
  const { open: openSelection, close: closeSelection } = selectionOverlay
  const selection = useMemo<Selection>(
    () => ({
      active: selecting,
      selected: selectedIds,
      start: (id) => {
        setSelectedIds(new Set([id]))
        openSelection('1')
      },
      toggle: (id) =>
        setSelectedIds((current) => {
          const next = new Set(current)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        }),
    }),
    [selecting, selectedIds, openSelection],
  )
  // Only what is on screen: filters may have hidden some selected ones.
  const selected = selecting ? visible.filter((e) => selectedIds.has(e.id)) : []
  const allSelected = selected.length > 0 && selected.length === visible.length

  function applyBulk(change: BulkChange) {
    const targets = selected
    setBulkEdit(null)
    closeSelection()
    updateExpenses(targets, change, user.uid).catch((error: unknown) => {
      console.warn('Bulk write rejected', error)
      showToast(copy.expense.rejected, 'error')
    })
    const n = targets.length
    let message: string
    if ('categoryId' in change) {
      const main = categoryById.get(change.categoryId)?.name ?? ''
      const sub = change.subcategoryId ? categoryById.get(change.subcategoryId)?.name : undefined
      const categoria = sub ? `${main} › ${sub}` : main
      message = fill(n === 1 ? copy.selection.movedCategoryOne : copy.selection.movedCategory, { n, categoria })
    } else if ('carId' in change) {
      const auto = cars.find((c) => c.id === change.carId)?.name
      message = auto
        ? fill(n === 1 ? copy.cars.linkedOne : copy.cars.linkedMany, { n, auto })
        : copy.cars.unlinked
    } else if (change.eventId) {
      const evento = eventById.get(change.eventId)?.name ?? copy.events.field
      message = fill(n === 1 ? copy.selection.movedEventOne : copy.selection.movedEvent, { n, evento })
    } else {
      message = copy.selection.removedEvent
    }
    showToast(message, 'success')
  }
  // Opened from Analisi on one subcategory: say which one.
  const onlyCategory = filters.categoryIds?.length === 1 ? categoryById.get(filters.categoryIds[0]) : undefined
  const subcategoryLabel = filters.subcategory
    ? `${onlyCategory?.name ?? ''} › ${
        filters.subcategory.id ? (categoryById.get(filters.subcategory.id)?.name ?? '') : copy.analysis.noSubcategory
      }`
    : null
  const suggestions = searchFocused
    ? searchSuggestions(
        search,
        {
          above: copy.movements.searchAbove,
          below: copy.movements.searchBelow,
          around: copy.movements.searchAround,
          examples: copy.movements.searchExamples,
        },
        formatCents,
        fill,
      )
    : []
  const activeFilters = countActiveFilters(filters)
  const isFiltered = activeFilters > 0 || search.trim() !== ''

  const loading = status === 'loading'
  const failed = status === 'error'

  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = sentinel.current
    // Before the recent ones arrive the list isn't on screen: its end always looks close.
    if (!node || allShown || !expensesLoaded) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setPaging({ key: listKey, rows: rows + PAGE_ROWS })
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [allShown, listKey, rows, expensesLoaded])

  return (
    <Screen title={copy.movements.title}>
      {selecting ? (
        <SelectionBar
          count={selected.length}
          totalCents={sumCents(selected)}
          allSelected={allSelected}
          onToggleAll={() => setSelectedIds(allSelected ? new Set() : new Set(visible.map((e) => e.id)))}
          onCategory={() => setBulkEdit('category')}
          onEvent={() => setBulkEdit('event')}
          onCar={cars.some((c) => c.endDate === null) ? () => setBulkEdit('car') : undefined}
          onDelete={() => {
            const targets = selected
            closeSelection()
            removeMany(targets)
          }}
          onClose={closeSelection}
        />
      ) : (
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <MagnifyingGlassIcon size={20} aria-hidden="true" />
            <input
              type="search"
              placeholder={copy.movements.search}
              aria-label={copy.movements.search}
              ref={searchInput}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onFocus={() => setSearchFocused(true)}
              // Delay so a tap on a suggestion lands before the chips disappear.
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              enterKeyHint="search"
            />
          </label>
          <Button variant="soft" className={styles.filtersButton} onClick={() => filtersOverlay.open('1')}>
            <FunnelSimpleIcon size={20} aria-hidden="true" />
            <span className="visually-hidden">{copy.movements.filters}</span>
            {activeFilters > 0 && <span className={styles.badge}>{activeFilters}</span>}
          </Button>
        </div>
      )}
      {selecting && <p className={styles.searchHint}>{copy.selection.hint}</p>}
      {!selecting && suggestions.length > 0 && (
        <div className={styles.suggestions}>
          <div className={styles.suggestionChips} role="group" aria-label={copy.movements.searchSuggestions}>
            {suggestions.map((s) => (
              <Chip
                key={s.value}
                aria-pressed={undefined}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                  setSearch(s.value)
                  searchInput.current?.focus()
                }}
              >
                {s.label}
              </Chip>
            ))}
          </div>
          {search.trim() === '' && <p className={styles.searchHint}>{copy.movements.searchHint}</p>}
        </div>
      )}
      {activeFilters > 0 && (
        <p className={styles.activeFilters}>
          {activeFilters === 1 ? copy.movements.oneFilter : fill(copy.movements.activeFilters, { n: activeFilters })}
          {subcategoryLabel && ` (${subcategoryLabel})`}
          {' · '}
          <button type="button" className={styles.linkButton} onClick={() => setFilters(DEFAULT_FILTERS)}>
            {copy.movements.reset}
          </button>
        </p>
      )}

      {!expensesLoaded ? (
        <RowsSkeleton rows={6} />
      ) : groups.length === 0 && !loading ? (
        <EmptyState
          icon={<ReceiptIcon size={48} weight="duotone" />}
          title={isFiltered ? copy.movements.emptyFilteredTitle : copy.movements.emptyTitle}
          line={isFiltered ? emptyFilteredLine : emptyLine}
        />
      ) : (
        <SelectionContext.Provider value={selection}>
          <div className={`${styles.days} ${selecting ? styles.selecting : ''}`}>
            {groups.map((group) => (
              <section key={group.date} className={styles.day} aria-label={formatDayHeading(group.date, today)}>
                <header className={styles.dayHeader}>
                  <h2 className={styles.dayTitle}>{formatDayHeading(group.date, today)}</h2>
                  {/* A day with only expenses "fuori dai totali" has no total. */}
                  {group.totalCents > 0 && (
                    <span className={`${styles.dayTotal} amount`}>{formatCents(group.totalCents)}</span>
                  )}
                </header>
                <ul className={styles.list}>
                  {group.expenses.map((expense) => (
                    <li key={expense.id}>
                      <ExpenseRow expense={expense} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {loading && allShown && <RowsSkeleton rows={3} />}
          </div>
        </SelectionContext.Provider>
      )}

      <div ref={sentinel} className={styles.footer}>
        {failed && (
          <p className={styles.note}>
            {copy.movements.loadFailed}{' '}
            <button type="button" className={styles.linkButton} onClick={retry}>
              {copy.movements.retry}
            </button>
          </p>
        )}
        {loading && loadedFrom && (
          <p className={styles.note} role="status">
            {fill(copy.movements.downloading, { mese: formatMonth(loadedFrom) })}
          </p>
        )}
        {status === 'ready' && allShown && groups.length > 0 && <p className={styles.note}>{copy.movements.endOfList}</p>}
      </div>

      <AnimatePresence>
        {bulkEdit && selecting && (
          <BulkEditSheet mode={bulkEdit} onApply={applyBulk} onClose={() => setBulkEdit(null)} />
        )}
        {filtersOverlay.current && (
          <FiltersSheet
            initial={filters}
            onClose={filtersOverlay.close}
            onApply={(next) => {
              setFilters(next)
              filtersOverlay.close()
            }}
          />
        )}
      </AnimatePresence>
    </Screen>
  )
}
