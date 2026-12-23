import { useId, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Switch } from '../components/Switch'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { concludeCar } from '../data/cars'
import { useData } from '../data/data-context'
import { setRecurringActive } from '../data/recurring'
import type { Car } from '../data/types'
import formStyles from '../sheet/ExpenseForm.module.css'
import styles from './CarScreens.module.css'
import { formatKm, parseKm } from './numbers'

/** "Concludi utilizzo": last day, last km, and the recurring expenses that end with the car. */
export function ConcludeCarDialog({ car, currentKm, onClose }: { car: Car; currentKm: number; onClose: () => void }) {
  const user = useCurrentUser()
  const { today, recurring } = useData()
  const { showToast } = useToast()
  const ids = { date: useId(), km: useId() }
  const [date, setDate] = useState(today)
  const [kmText, setKmText] = useState('')
  const [pause, setPause] = useState(true)
  const linked = recurring.filter((r) => r.carId === car.id && r.active)
  const km = parseKm(kmText)
  const lower = km !== null && km < currentKm
  const invalid = (kmText.trim() !== '' && km === null) || lower

  function confirm() {
    if (invalid) return
    const rejected = (error: unknown) => {
      console.warn('Car write rejected', error)
      showToast(copy.expense.rejected, 'error')
    }
    concludeCar(car.id, { date, km }, user.uid).catch(rejected)
    if (pause) for (const rec of linked) setRecurringActive(rec, false, user.uid, today).catch(rejected)
    showToast(fill(copy.cars.concludedToast, { auto: car.name }), 'success')
    onClose()
  }

  return (
    <ConfirmDialog
      title={fill(copy.cars.concludeTitle, { auto: car.name })}
      message={copy.cars.concludeMessage}
      confirmLabel={copy.cars.concludeConfirm}
      cancelLabel={copy.expense.cancel}
      tone="primary"
      confirmDisabled={invalid}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <div className={styles.dialogFields}>
        <label htmlFor={ids.date} className={formStyles.field}>
          <span className={formStyles.label}>{copy.cars.concludeDate}</span>
          <input
            id={ids.date}
            type="date"
            className={formStyles.input}
            value={date}
            min={car.startDate}
            max={today}
            onChange={(event) => event.target.value && setDate(event.target.value)}
          />
        </label>
        <label htmlFor={ids.km} className={formStyles.field}>
          <span className={formStyles.label}>{copy.cars.concludeKm}</span>
          <input
            id={ids.km}
            className={formStyles.input}
            inputMode="numeric"
            autoComplete="off"
            placeholder={formatKm(currentKm)}
            value={kmText}
            aria-invalid={invalid}
            onChange={(event) => setKmText(event.target.value)}
          />
          {invalid && (
            <span className={formStyles.error}>
              {lower ? fill(copy.cars.concludeKmLower, { km: formatKm(currentKm) }) : copy.cars.kmInvalid}
            </span>
          )}
        </label>
        {linked.length > 0 && (
          <Switch
            label={
              linked.length === 1
                ? fill(copy.cars.concludePauseOne, { nome: linked[0].title })
                : fill(copy.cars.concludePause, { n: linked.length })
            }
            checked={pause}
            onChange={setPause}
          />
        )}
      </div>
    </ConfirmDialog>
  )
}
