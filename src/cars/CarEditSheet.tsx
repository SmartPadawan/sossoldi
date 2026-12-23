import { CalendarBlankIcon } from '@phosphor-icons/react'
import { useId, useState, type CSSProperties } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { ICON_GROUPS } from '../categories/iconMeta'
import { CATEGORY_COLORS, categoryColor } from '../categories/palette'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { createCar, newCarId, updateCar, type CarPhotoChanges } from '../data/cars'
import { useData } from '../data/data-context'
import { photosEnabled } from '../firebase/config'
import { CAR_DOCUMENTS, type Car, type CarDocument } from '../data/types'
import styles from '../categories/CategoryEditSheet.module.css'
import { formatShortDate } from '../lib/dates'
import type { ReceiptDraft } from '../receipts/useReceiptPreview'
import formStyles from '../sheet/ExpenseForm.module.css'
import { CarDocumentField } from './CarDocumentField'
import { CAR_FUELS, type CarFuel } from './fuels'
import { formatKm, parseKm } from './numbers'

/** What a "car" can look like: from the category icons. */
const CAR_ICONS = ['Car', 'CarProfile', 'CarSimple', 'Jeep', 'Van', 'Truck', 'Taxi', 'Motorcycle', 'Scooter', 'Tractor']
const ICON_LABELS = new Map(ICON_GROUPS.flatMap((g) => g.icons.map((i) => [i.key as string, i.label])))

const KEEP: ReceiptDraft = { type: 'keep' }

interface CarEditSheetProps {
  /** Editing this one, or adding when null. */
  car: Car | null
  onClose: () => void
  /** After adding a car, instead of onClose: goes to its page. */
  onCreated?: (id: string) => void
}

export function CarEditSheet({ car, onClose, onCreated }: CarEditSheetProps) {
  const user = useCurrentUser()
  const { today, cars } = useData()
  const { showToast } = useToast()
  const ids = { form: useId(), name: useId(), plate: useId(), km: useId() }
  const [name, setName] = useState(car?.name ?? '')
  const [icon, setIcon] = useState(car?.icon ?? 'Car')
  // A color no other car has, to tell them apart.
  const [color, setColor] = useState(
    () =>
      car?.color ??
      (CATEGORY_COLORS.find((c) => !cars.some((other) => other.color === c.key)) ?? CATEGORY_COLORS[0]).key,
  )
  const [fuel, setFuel] = useState<CarFuel | null>(car?.fuel ?? null)
  const [plate, setPlate] = useState(car?.plate ?? '')
  const [kmText, setKmText] = useState(car ? formatKm(car.initialKm) : '')
  const [startDate, setStartDate] = useState(car?.startDate ?? today)
  const [photos, setPhotos] = useState<Partial<Record<CarDocument, ReceiptDraft>>>({})

  const km = parseKm(kmText)
  const kmInvalid = kmText.trim() !== '' && km === null
  const canSave = name.trim() !== '' && fuel !== null && km !== null

  function save() {
    if (!canSave || km === null || fuel === null) return
    const input = { name: name.trim(), icon, color, fuel, plate: plate.trim().toUpperCase(), initialKm: km, startDate }
    const changes: CarPhotoChanges = {}
    for (const slot of CAR_DOCUMENTS) {
      const change = photos[slot]
      if (change && change.type !== 'keep') changes[slot] = change
    }
    const id = car?.id ?? newCarId()
    const write = car ? updateCar(car, input, changes, user.uid) : createCar(id, input, changes, user.uid)
    write.catch((error: unknown) => {
      console.warn('Car write rejected', error)
      showToast(copy.expense.rejected, 'error')
    })
    showToast(car ? copy.cars.saved : copy.cars.created, 'success')
    if (car || !onCreated) onClose()
    else onCreated(id)
  }

  return (
    <Sheet
      title={car ? copy.cars.editTitle : copy.cars.newTitle}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button type="submit" form={ids.form} block disabled={!canSave}>
          {copy.cars.save}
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
        <div className={styles.preview}>
          <CategoryIcon icon={icon} color={color} size={64} />
          <span className={styles.previewName}>{name || copy.cars.newTitle}</span>
        </div>

        <label htmlFor={ids.name} className={styles.field}>
          <span className={styles.label}>{copy.cars.name}</span>
          <input
            id={ids.name}
            className={styles.input}
            value={name}
            maxLength={40}
            autoComplete="off"
            placeholder={copy.cars.namePlaceholder}
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.cars.icon}</legend>
          <div className={styles.chips}>
            {CAR_ICONS.map((key) => (
              <Chip
                key={key}
                selected={icon === key}
                icon={<CategoryIcon icon={key} color={color} size={36} />}
                aria-label={fill(copy.cars.iconLabel, { nome: ICON_LABELS.get(key) ?? key })}
                onClick={() => setIcon(key)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.cars.color}</legend>
          <div className={styles.colors}>
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                className={styles.swatch}
                style={{ '--cat': categoryColor(c.key) } as CSSProperties}
                aria-pressed={color === c.key}
                aria-label={c.label}
                onClick={() => setColor(c.key)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.cars.fuel}</legend>
          <div className={styles.chips}>
            {CAR_FUELS.map((f) => (
              <Chip key={f} selected={fuel === f} onClick={() => setFuel(f)}>
                {copy.cars.fuels[f]}
              </Chip>
            ))}
          </div>
          {fuel && <p className={styles.hint}>{copy.cars.fuelHints[fuel]}</p>}
        </fieldset>

        <label htmlFor={ids.km} className={styles.field}>
          <span className={styles.label}>{copy.cars.initialKm}</span>
          <input
            id={ids.km}
            className={styles.input}
            inputMode="numeric"
            autoComplete="off"
            placeholder={copy.cars.initialKmPlaceholder}
            value={kmText}
            aria-invalid={kmInvalid}
            onChange={(event) => setKmText(event.target.value)}
          />
          <span className={kmInvalid ? styles.error : styles.hint}>
            {kmInvalid ? copy.cars.kmInvalid : copy.cars.startHint}
          </span>
        </label>

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.cars.startDate}</legend>
          <div className={styles.chips}>
            <label className={`${formStyles.dateChip} ${formStyles.dateChipSelected}`}>
              <CalendarBlankIcon size={20} aria-hidden="true" />
              <span>{startDate === today ? copy.expense.today : formatShortDate(startDate)}</span>
              <input
                type="date"
                className={formStyles.dateInput}
                value={startDate}
                min="2000-01-01"
                max={today}
                onChange={(event) => event.target.value && setStartDate(event.target.value)}
                aria-label={copy.cars.startDate}
              />
            </label>
          </div>
        </fieldset>

        <label htmlFor={ids.plate} className={styles.field}>
          <span className={styles.label}>
            {copy.cars.plate} <span className={formStyles.hint}>· {copy.expense.titleHint}</span>
          </span>
          <input
            id={ids.plate}
            className={styles.input}
            value={plate}
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            placeholder={copy.cars.platePlaceholder}
            onChange={(event) => setPlate(event.target.value)}
          />
        </label>

        {photosEnabled && (
          <fieldset className={styles.fieldset}>
            <legend className={styles.label}>{copy.cars.documents}</legend>
            <p className={styles.hint}>{copy.cars.documentsHint}</p>
            {CAR_DOCUMENTS.map((slot) => (
              <CarDocumentField
                key={slot}
                car={car}
                slot={slot}
                draft={photos[slot] ?? KEEP}
                onChange={(next) => setPhotos((current) => ({ ...current, [slot]: next }))}
              />
            ))}
          </fieldset>
        )}
      </form>
    </Sheet>
  )
}
