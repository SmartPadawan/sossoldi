import { CheckCircleIcon, CircleIcon } from '@phosphor-icons/react'
import { getDocs, query, where } from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { RowsSkeleton } from '../components/Skeleton'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { updateExpenses } from '../data/bulk'
import { toExpense } from '../data/convert'
import { useData } from '../data/data-context'
import { expensesCol } from '../data/refs'
import { categoryPath, compareNewestFirst, displayTitle, isCounted } from '../data/selectors'
import type { Car, Expense } from '../data/types'
import { formatShortDate } from '../lib/dates'
import { formatCents } from '../lib/money'
import styles from './CarScreens.module.css'
import { expenseCarRelation, ownCarRelation } from './relation'

/** Firestore: values per "in" query. */
const IN_LIMIT = 30

/** Car expenses noted before the car existed (or imported): choose the ones to link to it. */
export function LinkExpensesSheet({ car, onClose }: { car: Car; onClose: () => void }) {
  const user = useCurrentUser()
  const { categories, categoryById } = useData()
  const { showToast } = useToast()
  const [found, setFound] = useState<Expense[] | null>(null)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())

  // Categories that say "car" themselves; subcategories that follow a main one come with it.
  const related = useMemo(
    () =>
      categories
        .filter((c) => (ownCarRelation(c) ?? 'none') !== 'none')
        .map((c) => ({ id: c.id, main: c.parentId === null })),
    [categories],
  )

  useEffect(() => {
    let active = true
    const queries = [true, false].flatMap((main) => {
      const ids = related.filter((c) => c.main === main).map((c) => c.id)
      const chunks: string[][] = []
      for (let i = 0; i < ids.length; i += IN_LIMIT) chunks.push(ids.slice(i, i + IN_LIMIT))
      return chunks.map((chunk) =>
        getDocs(query(expensesCol(), where(main ? 'categoryId' : 'subcategoryId', 'in', chunk))),
      )
    })
    Promise.all(queries)
      .then((snaps) => {
        if (!active) return
        const all = new Map<string, Expense>()
        for (const d of snaps.flatMap((s) => s.docs)) {
          const e = toExpense(d)
          if (e && isCounted(e) && e.carId === null && expenseCarRelation(e, categoryById) !== 'none') all.set(e.id, e)
        }
        setFound([...all.values()].sort(compareNewestFirst))
      })
      .catch((error: unknown) => {
        console.warn('Could not load car expenses', error)
        if (active) {
          showToast(copy.cars.loadFailed, 'error')
          setFound([])
        }
      })
    return () => {
      active = false
    }
    // Once, with the categories known when the sheet opens.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const list = found ?? []
  const all = list.length > 0 && selected.size === list.length

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function link() {
    const targets = list.filter((e) => selected.has(e.id))
    updateExpenses(targets, { carId: car.id }, user.uid).catch((error: unknown) => {
      console.warn('Bulk write rejected', error)
      showToast(copy.expense.rejected, 'error')
    })
    const n = targets.length
    showToast(fill(n === 1 ? copy.cars.linkedOne : copy.cars.linkedMany, { n, auto: car.name }), 'success')
    onClose()
  }

  return (
    <Sheet
      title={copy.cars.link}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button block disabled={selected.size === 0} onClick={link}>
          {fill(copy.cars.linkAction, { n: selected.size })}
        </Button>
      }
    >
      <div className={styles.linkSheet}>
        {found === null ? (
          <RowsSkeleton rows={5} />
        ) : list.length === 0 ? (
          <>
            <p>{copy.cars.linkNone}</p>
            <p className={styles.muted}>{copy.cars.linkNoCategories}</p>
          </>
        ) : (
          <>
            <p className={styles.muted}>{fill(copy.cars.linkIntro, { auto: car.name })}</p>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => setSelected(all ? new Set() : new Set(list.map((e) => e.id)))}
            >
              {all ? copy.selection.none : copy.selection.all}
            </button>
            <ul className={styles.plainList}>
              {list.map((e) => {
                const main = categoryById.get(e.categoryId)
                const sub = e.subcategoryId ? categoryById.get(e.subcategoryId) : undefined
                const on = selected.has(e.id)
                return (
                  <li key={e.id}>
                    <button type="button" className={styles.linkRow} aria-pressed={on} onClick={() => toggle(e.id)}>
                      {on ? (
                        <CheckCircleIcon size={26} weight="fill" className={styles.on} aria-hidden="true" />
                      ) : (
                        <CircleIcon size={26} className={styles.off} aria-hidden="true" />
                      )}
                      <CategoryIcon icon={sub?.icon ?? main?.icon} color={main?.color} size={36} />
                      <span className={styles.rowText}>
                        <strong>{displayTitle(e, categoryById)}</strong>
                        <span className={styles.muted}>
                          {formatShortDate(e.date)} · {categoryPath(e, categoryById)}
                        </span>
                      </span>
                      <span className="amount">{formatCents(e.amountCents)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </Sheet>
  )
}
