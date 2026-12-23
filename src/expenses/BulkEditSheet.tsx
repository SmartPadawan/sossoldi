import { PlusIcon } from '@phosphor-icons/react'
import { useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { CarPicker } from '../cars/CarPicker'
import { suggestIcon } from '../categories/iconMeta'
import { FALLBACK_ICON } from '../categories/useCategoryIcons'
import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { createCategory } from '../data/categories'
import { useData } from '../data/data-context'
import type { BulkChange } from '../data/bulk'
import { normalizeText } from '../lib/text'
import { EventPicker } from '../events/EventPicker'
import styles from './ExpenseMenu.module.css'

interface BulkEditSheetProps {
  mode: 'category' | 'event' | 'car'
  /** "Nuova sottocategoria" under the chosen main category (the bank import, its rules). */
  allowNewSubcategory?: boolean
  onApply: (change: BulkChange) => void
  onClose: () => void
}

/** The selection's "Categoria" (main, then subcategory), "Evento" and "Auto". */
export function BulkEditSheet({ mode, allowNewSubcategory = false, onApply, onClose }: BulkEditSheetProps) {
  const user = useCurrentUser()
  const { showToast } = useToast()
  const { mainCategories, categoryById, subcategoriesOf } = useData()
  const nameId = useId()
  const [mainId, setMainId] = useState<string | null>(null)
  const [newName, setNewName] = useState<string | null>(null)
  const main = mainId ? categoryById.get(mainId) : undefined
  const subs = main ? subcategoriesOf(main.id) : []

  function chooseMain(id: string) {
    // Without subcategories there's nothing else to ask (unless one can be added here).
    if (subcategoriesOf(id).length === 0 && !allowNewSubcategory) onApply({ categoryId: id, subcategoryId: null })
    else setMainId(id)
  }

  /** Creates the subcategory (works offline too) and picks it; a name already there is just picked. */
  function addSubcategory() {
    const name = (newName ?? '').trim()
    if (!main || !name) return
    const twin = subs.find((s) => normalizeText(s.name) === normalizeText(name))
    if (twin) {
      onApply({ categoryId: main.id, subcategoryId: twin.id })
      return
    }
    const input = {
      name: name.slice(0, 40),
      icon: suggestIcon(name) ?? FALLBACK_ICON,
      color: main.color,
      animationKey: null,
      special: null,
      outOfTotals: false,
      car: null,
      budgetMonthlyCents: null,
      alertThresholds: [],
    }
    const { id, write } = createCategory(input, main, subs, user.uid)
    write.catch((error: unknown) => {
      console.warn('Subcategory write rejected', error)
      showToast(copy.expense.rejected, 'error')
    })
    showToast(fill(copy.selection.subcategoryCreated, { nome: input.name, categoria: main.name }), 'success')
    onApply({ categoryId: main.id, subcategoryId: id })
  }

  const title =
    mode === 'event'
      ? copy.selection.eventTitle
      : mode === 'car'
        ? copy.cars.linkTitle
        : main
          ? main.name
          : copy.selection.categoryTitle

  return createPortal(
    <Sheet title={title} closeLabel={copy.expense.close} onClose={onClose} size="auto">
      {mode === 'car' ? (
        <div className={styles.eventView}>
          <p className={styles.hint}>{copy.cars.linkHint}</p>
          <CarPicker value={null} onChange={(carId) => onApply({ carId })} />
        </div>
      ) : mode === 'event' ? (
        <div className={styles.eventView}>
          <p className={styles.hint}>{copy.expenseMenu.eventHint}</p>
          <EventPicker value={null} onChange={(eventId) => onApply({ eventId })} />
        </div>
      ) : !main ? (
        <ul className={styles.actions}>
          {mainCategories.map((c) => (
            <li key={c.id}>
              <button type="button" className={styles.action} onClick={() => chooseMain(c.id)}>
                <CategoryIcon icon={c.icon} color={c.color} size={36} />
                <span className={styles.text}>{c.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className={styles.actions}>
          <li>
            <button
              type="button"
              className={styles.action}
              onClick={() => onApply({ categoryId: main.id, subcategoryId: null })}
            >
              <CategoryIcon icon={main.icon} color={main.color} size={36} />
              <span className={styles.text}>{copy.expense.noSubcategory}</span>
            </button>
          </li>
          {subs.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className={styles.action}
                onClick={() => onApply({ categoryId: main.id, subcategoryId: s.id })}
              >
                <CategoryIcon icon={s.icon} color={main.color} size={36} />
                <span className={styles.text}>{s.name}</span>
              </button>
            </li>
          ))}
          {allowNewSubcategory && (
            <li>
              {newName === null ? (
                <button type="button" className={styles.action} onClick={() => setNewName('')}>
                  <span className={styles.icon}>
                    <PlusIcon size={20} aria-hidden="true" />
                  </span>
                  <span className={styles.text}>{copy.selection.newSubcategory}</span>
                </button>
              ) : (
                <form
                  className={styles.newSub}
                  onSubmit={(event) => {
                    event.preventDefault()
                    addSubcategory()
                  }}
                >
                  <label htmlFor={nameId} className={styles.hint}>
                    {fill(copy.selection.newSubcategoryIn, { categoria: main.name })}
                  </label>
                  <input
                    id={nameId}
                    value={newName}
                    maxLength={40}
                    autoFocus
                    placeholder={copy.selection.newSubcategoryPlaceholder}
                    onChange={(e) => setNewName(e.target.value)}
                  />
                  <Button type="submit" disabled={!newName.trim()}>
                    {copy.selection.newSubcategoryAdd}
                  </Button>
                </form>
              )}
            </li>
          )}
        </ul>
      )}
    </Sheet>,
    document.body,
  )
}
