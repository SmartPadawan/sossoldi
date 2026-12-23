import { TrashIcon } from '@phosphor-icons/react'
import { useId, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { IconPicker } from '../categories/IconPicker'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy } from '../copy/it'
import { useData } from '../data/data-context'
import { createShortcut, deleteShortcut, newShortcutId, restoreShortcut, updateShortcut } from '../data/shortcuts'
import type { Shortcut, ShortcutInput } from '../data/types'
import { centsToInput, parseAmountToCents } from '../lib/money'
import formStyles from '../sheet/ExpenseForm.module.css'

interface ShortcutEditSheetProps {
  /** Editing this one, or creating when null. */
  shortcut: Shortcut | null
  /** Creating: fields already filled in (e.g. from an expense). */
  draft?: Partial<ShortcutInput>
  onClose: () => void
}

/** Name, optional amount, category, note of a shortcut. New ones go last in the list. */
export function ShortcutEditSheet({ shortcut, draft, onClose }: ShortcutEditSheetProps) {
  const user = useCurrentUser()
  const { mainCategories, categoryById, subcategoriesOf, shortcuts } = useData()
  const { showToast } = useToast()
  const ids = { form: useId(), title: useId(), amount: useId(), amountHint: useId(), note: useId() }

  const initial = shortcut ?? draft
  const [title, setTitle] = useState(initial?.title ?? '')
  const [amountText, setAmountText] = useState(initial?.amountCents ? centsToInput(initial.amountCents) : '')
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null)
  const [subcategoryId, setSubcategoryId] = useState<string | null>(initial?.subcategoryId ?? null)
  const [note, setNote] = useState(initial?.note ?? '')
  const [icon, setIcon] = useState<string | null>(initial?.icon ?? null)
  const [pickingIcon, setPickingIcon] = useState(false)

  const cents = amountText.trim() === '' ? null : parseAmountToCents(amountText)
  const amountInvalid = amountText.trim() !== '' && cents === null
  const category = categoryId ? categoryById.get(categoryId) : undefined
  const validCategory = category !== undefined && category.parentId === null
  const subcategories = validCategory ? subcategoriesOf(category.id) : []
  const validSub = subcategoryId !== null && subcategories.some((s) => s.id === subcategoryId) ? subcategoryId : null
  const canSave = title.trim().length > 0 && !amountInvalid && validCategory
  const sub = validSub ? categoryById.get(validSub) : undefined
  const categoryIconKey = sub?.icon ?? (validCategory ? category.icon : undefined)
  const color = validCategory ? category.color : undefined

  function chooseCategory(id: string) {
    setCategoryId(id)
    if (subcategoryId && categoryById.get(subcategoryId)?.parentId !== id) setSubcategoryId(null)
  }

  function rejected(error: unknown) {
    console.warn('Shortcut write rejected', error)
    showToast(copy.expense.rejected, 'error')
  }

  function save() {
    if (!canSave || !categoryId) return
    const input: ShortcutInput = {
      title: title.trim(),
      amountCents: cents,
      categoryId,
      subcategoryId: validSub,
      note: note.trim(),
      icon,
    }
    if (shortcut) {
      updateShortcut(shortcut, input, user.uid).catch(rejected)
    } else {
      const last = shortcuts.reduce((max, s) => Math.max(max, s.order), -1)
      createShortcut(newShortcutId(), input, last + 1, user.uid).catch(rejected)
    }
    navigator.vibrate?.(30)
    showToast(shortcut ? copy.shortcuts.saved : copy.shortcuts.created, 'success')
    onClose()
  }

  function remove() {
    if (!shortcut) return
    deleteShortcut(shortcut.id).catch(rejected)
    showToast(copy.shortcuts.deleted, 'info', {
      label: copy.expense.undo,
      onAction: () => void restoreShortcut(shortcut, user.uid).catch(rejected),
    })
    onClose()
  }

  return (
    <Sheet
      title={shortcut ? copy.shortcuts.editTitle : copy.shortcuts.newTitle}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button type="submit" form={ids.form} block disabled={!canSave}>
          {copy.shortcuts.save}
        </Button>
      }
    >
      <form
        id={ids.form}
        className={formStyles.form}
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <div className={formStyles.field}>
          <label htmlFor={ids.title} className={formStyles.label}>
            {copy.shortcuts.name}
          </label>
          <input
            id={ids.title}
            className={formStyles.input}
            maxLength={40}
            autoComplete="off"
            placeholder={copy.shortcuts.namePlaceholder}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        <div className={formStyles.field}>
          <label htmlFor={ids.amount} className={formStyles.label}>
            {copy.shortcuts.amount}
          </label>
          <div className={formStyles.amountRow}>
            <input
              id={ids.amount}
              className={`${formStyles.amount} amount`}
              inputMode="decimal"
              autoComplete="off"
              placeholder={copy.expense.amountPlaceholder}
              value={amountText}
              onChange={(event) => setAmountText(event.target.value)}
              aria-invalid={amountInvalid}
              aria-describedby={ids.amountHint}
            />
            <span className={`${formStyles.currency} amount`} aria-hidden="true">
              €
            </span>
          </div>
          {amountInvalid && <p className={formStyles.error}>{copy.expense.amountInvalid}</p>}
          <p id={ids.amountHint} className={formStyles.hint}>
            {copy.shortcuts.amountHint}
          </p>
        </div>

        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{copy.expense.category}</legend>
          <div className={formStyles.grid}>
            {mainCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`${formStyles.gridItem} ${c.id === categoryId ? formStyles.gridItemSelected : ''}`}
                aria-pressed={c.id === categoryId}
                onClick={() => chooseCategory(c.id)}
              >
                <CategoryIcon icon={c.icon} color={c.color} size={44} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {subcategories.length > 0 && (
          <fieldset className={formStyles.fieldset}>
            <legend className={formStyles.label}>{copy.expense.subcategory}</legend>
            <div className={formStyles.chips}>
              <Chip selected={validSub === null} onClick={() => setSubcategoryId(null)}>
                {copy.expense.noSubcategory}
              </Chip>
              {subcategories.map((s) => (
                <Chip key={s.id} selected={s.id === validSub} onClick={() => setSubcategoryId(s.id)}>
                  {s.name}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{copy.shortcuts.icon}</legend>
          <div className={formStyles.chips}>
            <Chip
              selected={icon === null}
              icon={categoryIconKey && <CategoryIcon icon={categoryIconKey} color={color} size={28} />}
              onClick={() => {
                setIcon(null)
                setPickingIcon(false)
              }}
            >
              {copy.shortcuts.iconCategory}
            </Chip>
            <Chip
              selected={icon !== null}
              icon={icon && <CategoryIcon icon={icon} color={color} size={28} />}
              aria-expanded={pickingIcon}
              onClick={() => setPickingIcon((open) => !open)}
            >
              {icon ? copy.shortcuts.iconChange : copy.shortcuts.iconPick}
            </Chip>
          </div>
          <p className={formStyles.hint}>{copy.shortcuts.iconHint}</p>
          {pickingIcon && (
            <IconPicker
              value={icon ?? ''}
              color={color}
              onChange={(next) => {
                setIcon(next)
                setPickingIcon(false)
              }}
            />
          )}
        </fieldset>

        <div className={formStyles.field}>
          <label htmlFor={ids.note} className={formStyles.label}>
            {copy.expense.note}
          </label>
          <textarea
            id={ids.note}
            className={`${formStyles.input} ${formStyles.textarea}`}
            rows={2}
            maxLength={1000}
            placeholder={copy.expense.notePlaceholder}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>

        {shortcut && (
          <div className={formStyles.editFooter}>
            <Button variant="ghost" className={formStyles.delete} onClick={remove}>
              <TrashIcon size={20} aria-hidden="true" />
              {copy.shortcuts.delete}
            </Button>
          </div>
        )}
      </form>
    </Sheet>
  )
}
