import { CalendarBlankIcon, PauseIcon, PlayIcon, TrashIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useId, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { CarPicker } from '../cars/CarPicker'
import { defaultCarId } from '../cars/draft'
import { carRelationOf } from '../cars/relation'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData, useLiveExpenses } from '../data/data-context'
import { createRecurring, deleteRecurring, newRecurringId, setRecurringActive, updateRecurring } from '../data/recurring'
import type { AmountType, Recurring, RecurringInput } from '../data/types'
import { useOnline } from '../hooks/useOnline'
import { formatDayMonth, formatDayMonthInstant } from '../lib/dates'
import { centsToInput, parseAmountToCents } from '../lib/money'
import formStyles from '../sheet/ExpenseForm.module.css'
import { generateDueOccurrences } from './generate'
import { FREQUENCY_TYPES, nextOccurrence, occurrencesBetween, shiftDay, type FrequencyType } from './schedule'
import { generationMessage } from './selectors'
import styles from './RecurringEditSheet.module.css'

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1)

interface RecurringEditSheetProps {
  /** Editing this one, or creating when null. */
  recurring: Recurring | null
  /** Creating: fields already filled in (e.g. proposed by the bank import). */
  draft?: Partial<RecurringInput>
  /** Called after a save (before onClose). */
  onSaved?: () => void
  onClose: () => void
}

export function RecurringEditSheet({ recurring, draft, onSaved, onClose }: RecurringEditSheetProps) {
  const user = useCurrentUser()
  const online = useOnline()
  const { today, mainCategories, categoryById, subcategoriesOf, members, cars } = useData()
  const { pendingExpenses } = useLiveExpenses()
  const { showToast } = useToast()
  const ids = { form: useId(), title: useId(), amount: useId(), day: useId(), note: useId() }

  const initial = recurring ?? draft
  const [title, setTitle] = useState(initial?.title ?? '')
  const [amountText, setAmountText] = useState(initial?.amountCents ? centsToInput(initial.amountCents) : '')
  const [amountType, setAmountType] = useState<AmountType>(initial?.amountType ?? 'fixed')
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null)
  const [subcategoryId, setSubcategoryId] = useState<string | null>(initial?.subcategoryId ?? null)
  const [note, setNote] = useState(initial?.note ?? '')
  // undefined = not touched: the house's only car, for a new car expense.
  const [chosenCar, setChosenCar] = useState<string | null | undefined>(recurring ? recurring.carId : undefined)
  const [type, setType] = useState<FrequencyType>(initial?.frequency?.type ?? 'monthly')
  const [months, setMonths] = useState<number[]>(initial?.frequency?.months ?? [Number(today.slice(5, 7))])
  const [day, setDay] = useState(initial?.frequency?.dayOfMonth ?? Number(today.slice(8, 10)))
  const [startDate, setStartDate] = useState(initial?.startDate ?? today)
  const [endDate, setEndDate] = useState<string | null>(recurring?.endDate ?? null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const cents = parseAmountToCents(amountText)
  const category = categoryId ? categoryById.get(categoryId) : undefined
  const validCategory = category !== undefined && category.parentId === null
  const subcategories = validCategory ? subcategoriesOf(category.id) : []
  const carRelation = validCategory
    ? carRelationOf(category, subcategoryId ? categoryById.get(subcategoryId) : undefined)
    : 'none'
  const showCar = cars.length > 0 && (carRelation !== 'none' || (chosenCar ?? null) !== null)
  const carId = chosenCar === undefined ? defaultCarId(carRelation, cars) : chosenCar
  const endInvalid = endDate !== null && endDate < startDate
  const monthsMissing = type === 'specificMonths' && months.length === 0
  const canSave =
    title.trim().length > 0 && cents !== null && validCategory && !endInvalid && !monthsMissing

  const frequency = type === 'specificMonths' ? { type, dayOfMonth: day, months } : { type, dayOfMonth: day }
  const schedule = { frequency, startDate, endDate }

  // What happens on save: due dates up to today are created right away.
  const beforeStart = shiftDay(startDate, -1)
  const generatedThrough = recurring
    ? beforeStart < recurring.generatedThrough
      ? beforeStart
      : recurring.generatedThrough
    : beforeStart
  const active = recurring?.active ?? true
  const backfill = active && !endInvalid && !monthsMissing ? occurrencesBetween(schedule, generatedThrough, today) : []
  const next = endInvalid || monthsMissing ? null : nextOccurrence(schedule, shiftDay(today, 1))
  const pendingOfThis = recurring
    ? pendingExpenses.filter((e) => e.recurringId === recurring.id && e.status === 'pending').length
    : 0

  function chooseCategory(id: string) {
    setCategoryId(id)
    if (subcategoryId && categoryById.get(subcategoryId)?.parentId !== id) setSubcategoryId(null)
  }

  function toggleMonth(month: number) {
    setMonths((current) =>
      current.includes(month) ? current.filter((m) => m !== month) : [...current, month].sort((a, b) => a - b),
    )
  }

  function reject(error: unknown) {
    console.warn('Recurring write rejected', error)
    showToast(copy.expense.rejected, 'error')
  }

  /** Once the server has the change, create what is due (also after going back online). */
  function generateAfter(write: Promise<void>) {
    write.then(
      () =>
        generateDueOccurrences(user.uid, today)
          .then((result) => {
            const message = generationMessage(result)
            if (message) showToast(message, 'info')
          })
          // Not lost: the next app start tries again.
          .catch((error: unknown) => console.warn('Recurring generation failed', error)),
      reject,
    )
  }

  function save() {
    if (!canSave || cents === null || !categoryId) return
    const input: RecurringInput = {
      title: title.trim(),
      amountCents: cents,
      amountType,
      categoryId,
      subcategoryId,
      note: note.trim(),
      frequency,
      startDate,
      endDate,
      carId,
    }
    generateAfter(
      recurring ? updateRecurring(recurring, input, user.uid) : createRecurring(newRecurringId(), input, user.uid),
    )
    navigator.vibrate?.(30)
    showToast(recurring ? copy.recurring.saved : copy.recurring.created, 'success')
    onSaved?.()
    onClose()
  }

  function togglePause() {
    if (!recurring) return
    const resume = !recurring.active
    const write = setRecurringActive(recurring, resume, user.uid, today)
    if (resume) generateAfter(write)
    else write.catch(reject)
    showToast(resume ? copy.recurring.resumedToast : copy.recurring.pausedToast, 'success')
    onClose()
  }

  function remove() {
    if (!recurring) return
    deleteRecurring(recurring, pendingExpenses).catch(reject)
    setConfirmDelete(false)
    showToast(copy.recurring.deleted, 'info')
    onClose()
  }

  const deleteMessage =
    pendingOfThis === 0
      ? copy.recurring.deleteNone
      : pendingOfThis === 1
        ? copy.recurring.deleteOne
        : fill(copy.recurring.deleteMany, { n: pendingOfThis })
  const author = recurring ? members.get(recurring.createdBy) : undefined

  let preview: string
  if (endInvalid) preview = ''
  else if (backfill.length === 1) preview = fill(copy.recurring.backfillOne, { data: formatDayMonth(backfill[0], today) })
  else if (backfill.length > 1)
    preview = fill(copy.recurring.backfillMany, { n: backfill.length, data: formatDayMonth(backfill[0], today) })
  else preview = next ? '' : copy.recurring.noDue
  const nextTemplate = recurring || backfill.length > 0 ? copy.recurring.nextDueLine : copy.recurring.firstDue
  const nextLine = next ? fill(nextTemplate, { data: formatDayMonth(next, today) }) : ''

  return (
    <Sheet
      title={recurring ? copy.recurring.editTitle : copy.recurring.newTitle}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button type="submit" form={ids.form} block disabled={!canSave}>
          {copy.recurring.save}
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
            {copy.recurring.name}
          </label>
          <input
            id={ids.title}
            className={formStyles.input}
            maxLength={40}
            autoComplete="off"
            placeholder={copy.recurring.namePlaceholder}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{copy.recurring.amountType}</legend>
          <div className={formStyles.chips}>
            <Chip selected={amountType === 'fixed'} onClick={() => setAmountType('fixed')}>
              {copy.recurring.fixed}
            </Chip>
            <Chip selected={amountType === 'variable'} onClick={() => setAmountType('variable')}>
              {copy.recurring.variable}
            </Chip>
          </div>
          <p className={formStyles.hint}>
            {amountType === 'fixed' ? copy.recurring.fixedHint : copy.recurring.variableHint}
          </p>
        </fieldset>

        <div className={formStyles.field}>
          <label htmlFor={ids.amount} className={formStyles.label}>
            {amountType === 'fixed' ? copy.recurring.amount : copy.recurring.amountEstimate}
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
              aria-invalid={amountText !== '' && cents === null}
            />
            <span className={`${formStyles.currency} amount`} aria-hidden="true">
              €
            </span>
          </div>
          {amountText !== '' && cents === null && <p className={formStyles.error}>{copy.expense.amountInvalid}</p>}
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
              <Chip selected={subcategoryId === null} onClick={() => setSubcategoryId(null)}>
                {copy.expense.noSubcategory}
              </Chip>
              {subcategories.map((s) => (
                <Chip key={s.id} selected={s.id === subcategoryId} onClick={() => setSubcategoryId(s.id)}>
                  {s.name}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}

        {showCar && (
          <fieldset className={formStyles.fieldset}>
            <legend className={formStyles.label}>{copy.cars.field}</legend>
            <CarPicker value={carId} onChange={setChosenCar} />
          </fieldset>
        )}

        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{copy.recurring.frequency}</legend>
          <div className={formStyles.chips}>
            {FREQUENCY_TYPES.map((t) => (
              <Chip key={t} selected={type === t} onClick={() => setType(t)}>
                {copy.recurring.frequencies[t]}
              </Chip>
            ))}
          </div>
          {type !== 'monthly' && type !== 'specificMonths' && (
            <p className={formStyles.hint}>
              {fill(copy.recurring.intervalFrom, {
                mese: copy.recurring.monthsLong[Number(startDate.slice(5, 7)) - 1],
              })}
            </p>
          )}
        </fieldset>

        {type === 'specificMonths' && (
          <fieldset className={formStyles.fieldset}>
            <legend className={formStyles.label}>{copy.recurring.months}</legend>
            <p className={formStyles.hint}>{copy.recurring.monthsHint}</p>
            <div className={styles.months}>
              {MONTHS.map((m) => (
                <label key={m} className={styles.month}>
                  <input type="checkbox" checked={months.includes(m)} onChange={() => toggleMonth(m)} />
                  <span>{copy.recurring.monthsShort[m - 1]}</span>
                </label>
              ))}
            </div>
            {monthsMissing && <p className={formStyles.error}>{copy.recurring.monthsMissing}</p>}
          </fieldset>
        )}

        <div className={formStyles.field}>
          <label htmlFor={ids.day} className={formStyles.label}>
            {copy.recurring.dayOfMonth}
          </label>
          <select
            id={ids.day}
            className={`${formStyles.input} ${styles.select}`}
            value={day}
            onChange={(event) => setDay(Number(event.target.value))}
          >
            {DAYS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          {day > 28 && <p className={formStyles.hint}>{copy.recurring.dayHint}</p>}
        </div>

        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{copy.recurring.startDate}</legend>
          <div className={formStyles.chips}>
            <label className={`${formStyles.dateChip} ${formStyles.dateChipSelected}`}>
              <CalendarBlankIcon size={20} aria-hidden="true" />
              <span>{formatDayMonth(startDate, today)}</span>
              <input
                type="date"
                className={formStyles.dateInput}
                value={startDate}
                min="2000-01-01"
                max="2100-12-31"
                onChange={(event) => event.target.value && setStartDate(event.target.value)}
                aria-label={copy.recurring.startDate}
              />
            </label>
          </div>
        </fieldset>

        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{copy.recurring.endDate}</legend>
          <div className={formStyles.chips}>
            <Chip selected={endDate === null} onClick={() => setEndDate(null)}>
              {copy.recurring.noEnd}
            </Chip>
            <label className={`${formStyles.dateChip} ${endDate ? formStyles.dateChipSelected : ''}`}>
              <CalendarBlankIcon size={20} aria-hidden="true" />
              <span>{endDate ? formatDayMonth(endDate, today) : copy.recurring.setEnd}</span>
              <input
                type="date"
                className={formStyles.dateInput}
                value={endDate ?? ''}
                min={startDate}
                max="2100-12-31"
                onChange={(event) => setEndDate(event.target.value || null)}
                aria-label={copy.recurring.setEnd}
              />
            </label>
          </div>
          {endInvalid && <p className={formStyles.error}>{copy.recurring.endBeforeStart}</p>}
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

        {active && (preview || nextLine) && (
          <p className={styles.preview} aria-live="polite">
            {[preview, nextLine].filter(Boolean).join(' ')}
            {backfill.length > 0 && !online && ` ${copy.recurring.offlineHint}`}
          </p>
        )}

        {recurring && (
          <div className={formStyles.editFooter}>
            {!recurring.active && <p className={styles.pausedNote}>{copy.recurring.pauseHint}</p>}
            <Button variant="soft" className={styles.pauseButton} onClick={togglePause}>
              {recurring.active ? (
                <PauseIcon size={20} weight="fill" aria-hidden="true" />
              ) : (
                <PlayIcon size={20} weight="fill" aria-hidden="true" />
              )}
              {recurring.active ? copy.recurring.pause : copy.recurring.resume}
            </Button>
            {recurring.createdAt && (
              <p className={formStyles.audit}>
                {fill(copy.recurring.createdBy, {
                  nome: author?.displayName ?? copy.expense.someone,
                  data: formatDayMonthInstant(recurring.createdAt),
                })}
              </p>
            )}
            <Button variant="ghost" className={formStyles.delete} onClick={() => setConfirmDelete(true)}>
              <TrashIcon size={20} aria-hidden="true" />
              {copy.recurring.delete}
            </Button>
          </div>
        )}

        <AnimatePresence>
          {confirmDelete && recurring && (
            <ConfirmDialog
              title={fill(copy.recurring.deleteTitle, { nome: recurring.title })}
              message={deleteMessage}
              confirmLabel={copy.expense.delete}
              cancelLabel={copy.expense.cancel}
              onConfirm={remove}
              onCancel={() => setConfirmDelete(false)}
            />
          )}
        </AnimatePresence>
      </form>
    </Sheet>
  )
}
