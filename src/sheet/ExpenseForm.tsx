import { CalendarBlankIcon, TrashIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'
import { Switch } from '../components/Switch'
import { useToast } from '../components/toast-context'
import { carDraftFrom, defaultCarId, resolveCarDraft, resolveDeadlineDraft } from '../cars/draft'
import { CarPicker } from '../cars/CarPicker'
import { DeadlineFields } from '../cars/DeadlineFields'
import { dueOf } from '../cars/deadlines'
import { formatConsumption, formatDue } from '../cars/format'
import { RefuelFields } from '../cars/RefuelFields'
import { carRelationOf, expenseCarRelation } from '../cars/relation'
import { carStats, lastKmBefore } from '../cars/stats'
import { resolveAnimation } from '../animations/resolve'
import { alertMessage } from '../budget/alertMessage'
import { budgetAlerts, safeLocalStorage, takeUnseenAlerts } from '../budget/budget'
import { useCelebration } from '../celebrations/celebration-context'
import { copy, fill } from '../copy/it'
import { setCarDeadlines } from '../data/cars'
import { useData, useLiveExpenses } from '../data/data-context'
import { createExpense, newExpenseId, updateExpense } from '../data/expenses'
import { refreshedEstimate, saveEstimate } from '../data/recurring'
import { inTotals, quickCategories, titleSuggestions } from '../data/selectors'
import type { Expense } from '../data/types'
import { addDaysYmd, formatDayMonthInstant, formatShortDate } from '../lib/dates'
import { centsToInput, formatCents, parseAmountToCents } from '../lib/money'
import { normalizeText } from '../lib/text'
import { useUrlOverlay } from '../hooks/useUrlOverlay'
import { photosEnabled } from '../firebase/config'
import { ReceiptField } from '../receipts/ReceiptField'
import { ReceiptViewer } from '../receipts/ReceiptViewer'
import { compressPhoto, PhotoTooLargeError } from '../receipts/compress'
import { useReceiptPreview, type ReceiptDraft } from '../receipts/useReceiptPreview'
import { EventPicker } from '../events/EventPicker'
import { isUnusual, usualAmount } from '../insights/unusual'
import { useExpenseActions } from '../expenses/useExpenseActions'
import { checkSave, defaultWarrantyUntil, specialOf } from '../expenses/taxAndWarranty'
import { clearNewExpenseDraft, peekNewExpenseDraft } from './newExpenseDraft'
import styles from './ExpenseForm.module.css'

const QUICK_CATEGORIES = 5
/** A new expense of exactly 1000,00 €. */
const EASTER_EGG_CENTS = 100_000

interface ExpenseFormProps {
  /** Present when editing. */
  expense: Expense | null
  /** Past expenses for title suggestions (live window + local cache). */
  history: Expense[]
  onDone: () => void
}

/** The expense sheet: new expense when `expense` is null, edit otherwise. */
export function ExpenseForm({ expense, history, onDone }: ExpenseFormProps) {
  const user = useCurrentUser()
  const { today, mainCategories, categoryById, subcategoriesOf, members, outOfTotals, recurring, cars, liveFrom } = useData()
  const { liveExpenses } = useLiveExpenses()
  const { showToast } = useToast()
  const { celebrate, afterCelebration } = useCelebration()
  const ids = {
    form: useId(),
    amount: useId(),
    title: useId(),
    note: useId(),
    date: useId(),
    warranty: useId(),
  }
  // A recurring occurrence waiting for its real amount ("Da confermare").
  const confirming = expense?.status === 'pending'
  // A new expense can start from a draft ("Duplica", a shared photo).
  const [draft] = useState(() => (expense ? null : peekNewExpenseDraft()))
  const start = expense ?? draft
  const { remove } = useExpenseActions()

  const [amountText, setAmountText] = useState(start?.amountCents ? centsToInput(start.amountCents) : '')
  const [amountTouched, setAmountTouched] = useState(false)
  const [title, setTitle] = useState(start?.title ?? '')
  const [titleFocused, setTitleFocused] = useState(false)
  const [suggestionsDismissed, setSuggestionsDismissed] = useState(false)
  const [categoryId, setCategoryId] = useState<string | null>(start?.categoryId ?? null)
  const [subcategoryId, setSubcategoryId] = useState<string | null>(start?.subcategoryId ?? null)
  const [date, setDate] = useState(expense?.date ?? today)
  const [note, setNote] = useState(start?.note ?? '')
  const [eventId, setEventId] = useState<string | null>(start?.eventId ?? null)
  const [deductible, setDeductible] = useState<boolean | null>(expense?.deductible ?? null)
  const [warrantyUntil, setWarrantyUntil] = useState<string | null>(expense?.warrantyUntil ?? null)
  const [carDraft, setCarDraft] = useState(() => carDraftFrom(expense, draft?.carId, draft?.carDeadline))
  const [askDeductible, setAskDeductible] = useState(false)
  const [receiptDraft, setReceiptDraft] = useState<ReceiptDraft>({ type: 'keep' })
  const receipt = useReceiptPreview(expense, receiptDraft)
  const viewer = useUrlOverlay('scontrino')
  const [showAll, setShowAll] = useState(false)
  const amountRef = useRef<HTMLInputElement>(null)

  // The draft is taken: the next new expense starts empty.
  useEffect(() => clearNewExpenseDraft(), [])

  // A photo shared from another app: shrink it like one taken here.
  const sharedPhoto = draft?.photo
  useEffect(() => {
    if (!sharedPhoto) return
    let active = true
    compressPhoto(sharedPhoto)
      .then((photo) => active && setReceiptDraft({ type: 'set', photo }))
      .catch((error: unknown) => {
        if (active)
          showToast(error instanceof PhotoTooLargeError ? copy.expense.photoTooLarge : copy.expense.photoUnreadable, 'error')
      })
    return () => {
      active = false
    }
  }, [sharedPhoto, showToast])

  useEffect(() => {
    if (confirming) {
      // The estimate is there: select it so typing replaces it.
      amountRef.current?.focus()
      amountRef.current?.select()
      return
    }
    if (expense) return
    // Focus the amount right away on a new expense (opens the number pad).
    const focusAmount = () => {
      const active = document.activeElement
      if (active === document.body || active?.id === 'launch-focus' || active === null) {
        amountRef.current?.focus()
      }
    }
    amountRef.current?.focus()
    // Placeholder input focused by index.html for the app shortcut.
    document.getElementById('launch-focus')?.remove()
    // Again after the sheet animation: some browsers drop focus during it.
    const timer = setTimeout(focusAmount, 450)
    return () => clearTimeout(timer)
  }, [expense, confirming])

  const cents = parseAmountToCents(amountText)
  const category = categoryId ? categoryById.get(categoryId) : undefined
  const validCategory = category !== undefined && category.parentId === null
  // Category chips: most used in the last 60 days first, then by order.
  const chipCategories = useMemo(() => {
    const list = quickCategories(liveExpenses, today, mainCategories, categoryById, QUICK_CATEGORIES)
    if (category && !list.includes(category)) list.unshift(category)
    return list
  }, [liveExpenses, today, categoryById, mainCategories, category])

  const subcategories = validCategory ? subcategoriesOf(category.id) : []
  // Car expenses: which one, and for a refuel its km and litres.
  const carRelation = validCategory
    ? carRelationOf(category, subcategoryId ? categoryById.get(subcategoryId) : undefined)
    : 'none'
  const carId = carDraft.carId === undefined ? defaultCarId(carRelation, cars) : carDraft.carId
  const showCar = cars.length > 0 && (carRelation !== 'none' || (carDraft.carId ?? null) !== null)
  const car = showCar && carId ? cars.find((c) => c.id === carId) : undefined
  const carFields = resolveCarDraft(carDraft, { relation: carRelation, car, amountCents: cents })
  const deadline = car
    ? resolveDeadlineDraft(carDraft, {
        car,
        relation: carRelation,
        title,
        categoryName: (subcategoryId ? categoryById.get(subcategoryId)?.name : undefined) ?? category?.name ?? '',
        date,
        today,
        expense,
      })
    : null
  const canSave =
    cents !== null &&
    validCategory &&
    !carFields.kmInvalid &&
    !carFields.quantityInvalid &&
    !deadline?.kmInvalid &&
    !deadline?.nextKmInvalid
  // Chosen per category in Altro › Categorie: 730, warranty or nothing.
  const special = validCategory
    ? specialOf(category, subcategoryId ? categoryById.get(subcategoryId) : undefined)
    : 'none'
  const showDeductible = special === 'deductible'
  const showWarranty = special === 'warranty' || warrantyUntil !== null
  const hasReceipt = receiptDraft.type === 'set' || (receiptDraft.type === 'keep' && (expense?.hasReceipt ?? false))

  const suggestions = useMemo(() => {
    const list = titleSuggestions(history, title)
    // Hide the suggestion that is exactly what's already typed and chosen.
    return list.filter(
      (s) => !(normalizeText(s.title) === normalizeText(title) && s.categoryId === categoryId),
    )
  }, [history, title, categoryId])
  const showSuggestions = titleFocused && !suggestionsDismissed && suggestions.length > 0

  function chooseCategory(id: string) {
    setCategoryId(id)
    if (subcategoryId && categoryById.get(subcategoryId)?.parentId !== id) setSubcategoryId(null)
    setShowAll(false)
  }

  function chooseSuggestion(s: { title: string; categoryId: string; subcategoryId: string | null }) {
    setTitle(s.title)
    setSuggestionsDismissed(true)
    const main = categoryById.get(s.categoryId)
    if (main && main.parentId === null) {
      setCategoryId(main.id)
      const sub = s.subcategoryId ? categoryById.get(s.subcategoryId) : undefined
      setSubcategoryId(sub && sub.parentId === main.id ? sub.id : null)
    }
  }

  /** `deductibleAnswer`: the reply to "Non è detraibile?". */
  function save(deductibleAnswer?: boolean) {
    if (!canSave || cents === null || !categoryId) return
    const finalDeductible = special === 'deductible' ? (deductibleAnswer ?? deductible) : null
    const check = checkSave({ special, deductible: finalDeductible, warrantyUntil, hasReceipt: hasReceipt || !photosEnabled })
    if (check === 'askDeductible') {
      setAskDeductible(true)
      return
    }
    if (check !== 'ok') {
      showToast(
        check === 'deductibleNeedsReceipt' ? copy.expense.deductibleNeedsReceipt : copy.expense.warrantyNeedsReceipt,
        'error',
      )
      return
    }
    const input = {
      title: title.trim(),
      amountCents: cents,
      date,
      categoryId,
      subcategoryId,
      note: note.trim(),
      eventId,
      deductible: finalDeductible,
      warrantyUntil,
      // A car this phone doesn't know (yet): leave its fields as they are.
      ...(expense && !car && carId !== null && carId === expense.carId
        ? { carId, odometerKm: expense.odometerKm, refuel: expense.refuel, carDeadline: expense.carDeadline }
        : {
            carId: carFields.carId,
            odometerKm:
              deadline?.kind === 'service' || deadline?.kind === 'inspection'
                ? deadline.odometerKm
                : carFields.odometerKm,
            refuel: carFields.refuel,
            carDeadline: deadline?.kind ?? null,
          }),
    }
    const receiptChange =
      receiptDraft.type === 'set'
        ? receiptDraft
        : receiptDraft.type === 'remove' && expense?.hasReceipt
          ? receiptDraft
          : ({ type: 'keep' } as const)
    const id = expense?.id ?? newExpenseId()
    // Budget thresholds passed by this change (current month, this device).
    const status = confirming ? 'confirmed' : (expense?.status ?? 'confirmed')
    const changed = { ...(expense ?? {}), ...input, id, status } as Expense
    const after = [...liveExpenses.filter((e) => e.id !== id), changed]
    const alerts = takeUnseenAlerts(
      budgetAlerts(mainCategories, inTotals(liveExpenses, outOfTotals), inTotals(after, outOfTotals), today),
      safeLocalStorage(),
    )
    const write = expense
      ? updateExpense(expense, input, user.uid, receiptChange, { confirm: confirming })
      : createExpense(id, input, user.uid, receiptChange)
    write.catch((error: unknown) => {
      console.warn('Write rejected', error)
      showToast(copy.expense.rejectedKept, 'error')
    })
    // Paid: the car's deadline moves to the next one.
    const moved = car && deadline?.kind && deadline.next ? { kind: deadline.kind, due: deadline.next } : null
    const before = car && moved ? dueOf(car.deadlines, moved.kind) : null
    const deadlineMoved = moved && (moved.due.date !== before?.date || moved.due.km !== before.km) ? moved : null
    if (car && deadlineMoved) {
      const { kind, due } = deadlineMoved
      setCarDeadlines(
        car.id,
        { ...car.deadlines, [kind]: due.date, ...(kind === 'service' ? { serviceKm: due.km } : {}) },
        user.uid,
      ).catch((error: unknown) => console.warn('Car deadline not saved', error))
    }
    navigator.vibrate?.(30)
    onDone()
    if (confirming) {
      showToast(copy.recurring.confirmed, 'success')
      // A bill: the estimate of its recurring expense follows the last 3 bills.
      const rec = recurring.find((r) => r.id === expense?.recurringId)
      if (rec && expense) {
        refreshedEstimate(rec, [{ id: expense.id, date, amountCents: cents }])
          .then((update) => update && saveEstimate(rec, update, user.uid))
          .catch((error: unknown) => console.warn('Estimate not updated', error))
      }
    } else if (expense) {
      showToast(copy.expense.updated, 'success')
    } else if (cents === EASTER_EGG_CENTS) {
      celebrate({ type: 'easterEgg' })
    } else {
      const sub = subcategoryId ? categoryById.get(subcategoryId) : undefined
      celebrate({ type: 'saved', animation: resolveAnimation(category, sub), offline: !navigator.onLine })
    }
    // After the animation (right away for edits).
    for (const alert of alerts) afterCelebration(() => showToast(alertMessage(alert), 'warning'))
    if (deadlineMoved && (deadlineMoved.due.date || deadlineMoved.due.km !== null)) {
      const message = fill(copy.cars.nextSaved, {
        cosa: copy.cars.deadline[deadlineMoved.kind],
        quando: formatDue(deadlineMoved.due).toLowerCase(),
      })
      afterCelebration(() => showToast(message, 'info'))
    }
    // A full tank closes a stretch: say how it went (when the whole stretch is at hand).
    if (car && carFields.refuel?.full) {
      const others = history.filter((e) => e.id !== id)
      const isFuel = (e: Expense) => expenseCarRelation(e, categoryById) === 'fuel'
      const refuel = carStats(car, [...others, changed], isFuel, today).refuels.find((r) => r.expense.id === id)
      if (refuel?.per100 && refuel.since && refuel.since >= liveFrom) {
        const message = fill(copy.cars.refuelSaved, {
          auto: car.name,
          consumo: formatConsumption(refuel.per100, refuel.energy),
        })
        afterCelebration(() => showToast(message, 'info'))
      }
    }
    // Much more than usual for this title: maybe a typo (1200 for 12,00).
    const usual = usualAmount(history, input.title, date, id)
    if (isUnusual(cents, usual)) {
      const message = fill(copy.unusual.saved, {
        titolo: input.title,
        importo: formatCents(cents),
        solito: formatCents(usual),
      })
      afterCelebration(() => showToast(message, 'warning'))
    }
  }

  const yesterday = addDaysYmd(today, -1)
  const customDate = date !== today && date !== yesterday
  const author = expense ? members.get(expense.createdBy) : undefined
  const editor = expense ? members.get(expense.updatedBy) : undefined
  const edited =
    expense?.updatedAt &&
    expense.createdAt &&
    (expense.updatedBy !== expense.createdBy ||
      Math.abs(expense.updatedAt.getTime() - expense.createdAt.getTime()) > 60_000)

  return (
    <Sheet
      title={confirming ? copy.recurring.confirmTitle : expense ? copy.expense.editTitle : copy.expense.newTitle}
      closeLabel={copy.expense.close}
      onClose={onDone}
      footer={
        <Button type="submit" form={ids.form} block disabled={!canSave}>
          {confirming ? copy.recurring.confirmSave : copy.expense.save}
        </Button>
      }
    >
    <form
      id={ids.form}
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      {/* 1. Amount */}
      <div className={styles.field}>
        <label htmlFor={ids.amount} className={styles.label}>
          {copy.expense.amount}
        </label>
        <div className={styles.amountRow}>
          <input
            ref={amountRef}
            id={ids.amount}
            className={`${styles.amount} amount`}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="next"
            placeholder={copy.expense.amountPlaceholder}
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            onBlur={() => setAmountTouched(true)}
            aria-invalid={amountTouched && amountText !== '' && cents === null}
            aria-describedby={`${ids.amount}-error`}
          />
          <span className={`${styles.currency} amount`} aria-hidden="true">
            €
          </span>
        </div>
        <p id={`${ids.amount}-error`} className={styles.error} role="alert">
          {amountTouched && amountText !== '' && cents === null ? copy.expense.amountInvalid : ''}
        </p>
        {confirming && expense && (
          <p className={styles.confirmHint}>
            {fill(copy.recurring.confirmHint, { importo: formatCents(expense.amountCents) })}
          </p>
        )}
      </div>

      {/* 2. Title with suggestions */}
      <div className={styles.field}>
        <label htmlFor={ids.title} className={styles.label}>
          {copy.expense.title} <span className={styles.hint}>· {copy.expense.titleHint}</span>
        </label>
        <input
          id={ids.title}
          className={styles.input}
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          placeholder={copy.expense.titlePlaceholder}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value)
            setSuggestionsDismissed(false)
          }}
          onFocus={() => setTitleFocused(true)}
          // Delay so a tap on a suggestion lands before the list disappears.
          onBlur={() => setTimeout(() => setTitleFocused(false), 150)}
          aria-autocomplete="list"
          aria-controls={showSuggestions ? `${ids.title}-suggestions` : undefined}
        />
        {showSuggestions && (
          <ul id={`${ids.title}-suggestions`} className={styles.suggestions} aria-label={copy.expense.suggestions}>
            {suggestions.map((s) => {
              const main = categoryById.get(s.categoryId)
              const sub = s.subcategoryId ? categoryById.get(s.subcategoryId) : undefined
              return (
                <li key={`${s.title}-${s.categoryId}`}>
                  <button
                    type="button"
                    className={styles.suggestion}
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => chooseSuggestion(s)}
                  >
                    <CategoryIcon icon={sub?.icon ?? main?.icon} color={main?.color} size={32} />
                    <span className={styles.suggestionText}>
                      <strong>{s.title}</strong>
                      <span>{[main?.name, sub?.name].filter(Boolean).join(' › ')}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {/* 3. Category */}
      <fieldset className={styles.fieldset}>
        <legend className={styles.label}>{copy.expense.category}</legend>
        {showAll ? (
          <div className={styles.grid}>
            {mainCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`${styles.gridItem} ${c.id === categoryId ? styles.gridItemSelected : ''}`}
                aria-pressed={c.id === categoryId}
                onClick={() => chooseCategory(c.id)}
              >
                <CategoryIcon icon={c.icon} color={c.color} size={44} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className={styles.chips}>
            {chipCategories.map((c) => (
              <Chip
                key={c.id}
                selected={c.id === categoryId}
                icon={<CategoryIcon icon={c.icon} color={c.color} size={32} />}
                onClick={() => chooseCategory(c.id)}
              >
                {c.name}
              </Chip>
            ))}
          </div>
        )}
        <Button variant="ghost" className={styles.more} onClick={() => setShowAll((v) => !v)}>
          {showAll ? copy.expense.fewerCategories : copy.expense.allCategories}
        </Button>
      </fieldset>

      {/* 4. Subcategory */}
      {subcategories.length > 0 && (
        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.expense.subcategory}</legend>
          <div className={styles.chips}>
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

      {/* Car (only for car expenses) */}
      {showCar && (
        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.cars.field}</legend>
          <CarPicker
            value={car?.id ?? null}
            onChange={(next) => setCarDraft((d) => ({ ...d, carId: next, energy: null, nextDate: undefined, nextKm: undefined }))}
          />
        </fieldset>
      )}
      {car && carRelation === 'fuel' && (
        <RefuelFields
          car={car}
          draft={carDraft}
          resolved={carFields}
          lastKm={lastKmBefore(car, history, date, expense?.id ?? null)}
          onChange={(change) => setCarDraft((d) => ({ ...d, ...change }))}
        />
      )}

      {car && deadline && carRelation !== 'fuel' && (
        <DeadlineFields
          draft={carDraft}
          resolved={deadline}
          lastKm={lastKmBefore(car, history, date, expense?.id ?? null)}
          onChange={(change) => setCarDraft((d) => ({ ...d, ...change }))}
        />
      )}

      {/* 5. Date */}
      <fieldset className={styles.fieldset}>
        <legend className={styles.label}>{copy.expense.date}</legend>
        <div className={styles.chips}>
          <Chip selected={date === today} onClick={() => setDate(today)}>
            {copy.expense.today}
          </Chip>
          <Chip selected={date === yesterday} onClick={() => setDate(yesterday)}>
            {copy.expense.yesterday}
          </Chip>
          <label className={`${styles.dateChip} ${customDate ? styles.dateChipSelected : ''}`}>
            <CalendarBlankIcon size={20} aria-hidden="true" />
            <span>{customDate ? formatShortDate(date) : copy.expense.otherDate}</span>
            <input
              id={ids.date}
              type="date"
              className={styles.dateInput}
              value={date}
              max="2100-12-31"
              onChange={(event) => event.target.value && setDate(event.target.value)}
              aria-label={copy.expense.otherDate}
            />
          </label>
        </div>
      </fieldset>

      {/* Event (optional) */}
      <fieldset className={styles.fieldset}>
        <legend className={styles.label}>
          {copy.events.field} <span className={styles.hint}>· {copy.expense.titleHint}</span>
        </legend>
        <EventPicker value={eventId} onChange={setEventId} />
      </fieldset>

      {/* 6. Note */}
      <div className={styles.field}>
        <label htmlFor={ids.note} className={styles.label}>
          {copy.expense.note}
        </label>
        <textarea
          id={ids.note}
          className={`${styles.input} ${styles.textarea}`}
          rows={2}
          maxLength={1000}
          placeholder={copy.expense.notePlaceholder}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      {/* 7. Receipt */}
      {photosEnabled && (
        <div className={styles.field}>
          <span className={styles.label}>{copy.expense.receipt}</span>
          <ReceiptField
            preview={receipt}
            onPhoto={(photo) => setReceiptDraft({ type: 'set', photo })}
            onRemove={() => setReceiptDraft({ type: 'remove' })}
            onOpen={() => viewer.open('1')}
          />
        </div>
      )}

      {/* Health expenses: 730 */}
      {showDeductible && (
        <Switch
          label={copy.expense.deductible}
          hint={photosEnabled ? copy.expense.deductibleHint : copy.expense.deductibleHintNoPhotos}
          checked={deductible === true}
          onChange={setDeductible}
        />
      )}

      {/* Purchases: warranty */}
      {showWarranty && (
        <div className={styles.field}>
          <Switch
            label={copy.expense.warranty}
            hint={photosEnabled ? copy.expense.warrantyHint : copy.expense.warrantyHintNoPhotos}
            checked={warrantyUntil !== null}
            onChange={(on) => setWarrantyUntil(on ? defaultWarrantyUntil(date) : null)}
          />
          {warrantyUntil !== null && (
            <label htmlFor={ids.warranty} className={styles.warrantyDate}>
              <span>{copy.expense.warrantyUntil}</span>
              <input
                id={ids.warranty}
                type="date"
                className={styles.input}
                value={warrantyUntil}
                min={date}
                max="2100-12-31"
                onChange={(event) => event.target.value && setWarrantyUntil(event.target.value)}
              />
            </label>
          )}
        </div>
      )}

      {expense && (
        <div className={styles.editFooter}>
          <p className={styles.audit}>
            {expense.createdAt &&
              fill(copy.expense.createdBy, {
                nome: author?.displayName ?? copy.expense.someone,
                data: formatDayMonthInstant(expense.createdAt),
              })}
            {edited &&
              expense.updatedAt &&
              ` · ${fill(copy.expense.updatedBy, {
                nome: editor?.displayName ?? copy.expense.someone,
                data: formatDayMonthInstant(expense.updatedAt),
              })}`}
          </p>
          <Button
            variant="ghost"
            className={styles.delete}
            onClick={() => {
              // No confirmation: the toast offers "Annulla" for a few seconds.
              onDone()
              remove(expense)
            }}
          >
            <TrashIcon size={20} aria-hidden="true" />
            {copy.expense.delete}
          </Button>
        </div>
      )}

      {askDeductible && (
        <ConfirmDialog
          title={copy.expense.deductibleAskTitle}
          message={fill(copy.expense.deductibleAskMessage, { categoria: category?.name ?? '' })}
          confirmLabel={copy.expense.deductibleAskNo}
          cancelLabel={copy.expense.deductibleAskYes}
          tone="primary"
          onConfirm={() => {
            setAskDeductible(false)
            setDeductible(false)
            save(false)
          }}
          onCancel={() => {
            // Back to the form with the switch on: the receipt may still be missing.
            setAskDeductible(false)
            setDeductible(true)
          }}
        />
      )}

      <AnimatePresence>
        {viewer.current && <ReceiptViewer src={receipt.src} onClose={viewer.close} />}
      </AnimatePresence>
    </form>
    </Sheet>
  )
}
