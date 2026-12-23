import { useId, useState } from 'react'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { Sheet } from '../components/Sheet'
import { copy } from '../copy/it'
import { photosEnabled } from '../firebase/config'
import { useData } from '../data/data-context'
import { DEFAULT_FILTERS, type MovementFilters } from './movementFilters'
import { PERIOD_KEYS } from './periods'
import styles from './FiltersSheet.module.css'

interface FiltersSheetProps {
  initial: MovementFilters
  onApply: (filters: MovementFilters) => void
  onClose: () => void
}

export function FiltersSheet({ initial, onApply, onClose }: FiltersSheetProps) {
  const { mainCategories, members } = useData()
  const [f, setF] = useState(initial)
  const ids = { from: useId(), to: useId() }
  const allCategoryIds = mainCategories.map((c) => c.id)
  const selectedCategories = new Set(f.categoryIds ?? allCategoryIds)

  function toggleCategory(id: string) {
    const next = new Set(selectedCategories)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    // A subcategory filter (from Analisi) goes with the category choice.
    setF({ ...f, categoryIds: next.size === allCategoryIds.length ? null : [...next], subcategory: null })
  }

  function toggleAuthor(uid: string) {
    const all = [...members.keys()]
    const current = new Set(f.createdBy ?? all)
    if (current.has(uid)) current.delete(uid)
    else current.add(uid)
    setF({ ...f, createdBy: current.size === all.length || current.size === 0 ? null : [...current] })
  }

  return (
    <Sheet
      title={copy.movements.filtersTitle}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <div className={styles.footer}>
          <Button variant="soft" onClick={() => setF(DEFAULT_FILTERS)}>
            {copy.movements.reset}
          </Button>
          <Button block onClick={() => onApply(f)}>
            {copy.movements.apply}
          </Button>
        </div>
      }
    >
      <div className={styles.body}>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>{copy.movements.period}</legend>
          <div className={styles.chips}>
            {PERIOD_KEYS.map((key) => (
              <Chip key={key} selected={f.period === key} onClick={() => setF({ ...f, period: key })}>
                {copy.movements.periods[key]}
              </Chip>
            ))}
          </div>
          {f.period === 'custom' && (
            <div className={styles.dates}>
              <label htmlFor={ids.from}>
                {copy.movements.from}
                <input
                  id={ids.from}
                  type="date"
                  value={f.customFrom ?? ''}
                  max={f.customTo ?? undefined}
                  onChange={(e) => setF({ ...f, customFrom: e.target.value || null })}
                />
              </label>
              <label htmlFor={ids.to}>
                {copy.movements.to}
                <input
                  id={ids.to}
                  type="date"
                  value={f.customTo ?? ''}
                  min={f.customFrom ?? undefined}
                  onChange={(e) => setF({ ...f, customTo: e.target.value || null })}
                />
              </label>
            </div>
          )}
        </fieldset>

        <fieldset className={styles.group}>
          <legend className={styles.legend}>{copy.movements.categories}</legend>
          <div className={styles.inline}>
            <Button variant="ghost" onClick={() => setF({ ...f, categoryIds: null, subcategory: null })}>
              {copy.movements.allCategories}
            </Button>
            <Button variant="ghost" onClick={() => setF({ ...f, categoryIds: [], subcategory: null })}>
              {copy.movements.noCategories}
            </Button>
          </div>
          <ul className={styles.checklist}>
            {mainCategories.map((c) => (
              <li key={c.id}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={selectedCategories.has(c.id)}
                    onChange={() => toggleCategory(c.id)}
                  />
                  <CategoryIcon icon={c.icon} color={c.color} size={32} />
                  <span>{c.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        {photosEnabled && (
          <fieldset className={styles.group}>
            <legend className={styles.legend}>{copy.movements.receipt}</legend>
            <div className={styles.chips}>
              {(
                [
                  ['any', copy.movements.receiptAny],
                  ['with', copy.movements.receiptWith],
                  ['without', copy.movements.receiptWithout],
                ] as const
              ).map(([value, label]) => (
                <Chip key={value} selected={f.receipt === value} onClick={() => setF({ ...f, receipt: value })}>
                  {label}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}

        {members.size > 1 && (
          <fieldset className={styles.group}>
            <legend className={styles.legend}>{copy.movements.author}</legend>
            <div className={styles.chips}>
              <Chip selected={f.createdBy === null} onClick={() => setF({ ...f, createdBy: null })}>
                {copy.movements.anyone}
              </Chip>
              {[...members.values()].map((m) => (
                <Chip
                  key={m.uid}
                  selected={f.createdBy !== null && f.createdBy.includes(m.uid)}
                  icon={<Avatar member={m} size={28} others={[...members.values()]} />}
                  onClick={() => toggleAuthor(m.uid)}
                >
                  {m.displayName}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}
      </div>
    </Sheet>
  )
}
