import { useId } from 'react'
import { copy, fill } from '../copy/it'
import formStyles from '../sheet/ExpenseForm.module.css'
import { formatKm } from './numbers'
import styles from './RefuelFields.module.css'
import { checkKm } from './stats'

interface KmFieldProps {
  value: string
  /** The same, read; null when empty or unreadable. */
  km: number | null
  invalid: boolean
  /** Highest reading known before this one. */
  lastKm: number
  onChange: (value: string) => void
}

/** The odometer reading of an expense, checked against the one before. Optional. */
export function KmField({ value, km, invalid, lastKm, onChange }: KmFieldProps) {
  const id = useId()
  const check = checkKm(km, lastKm)
  const last = formatKm(lastKm)
  return (
    <div className={formStyles.field}>
      <label htmlFor={id} className={formStyles.label}>
        {copy.cars.km} <span className={formStyles.hint}>· {copy.expense.titleHint}</span>
      </label>
      <input
        id={id}
        className={formStyles.input}
        inputMode="numeric"
        autoComplete="off"
        placeholder={copy.cars.kmPlaceholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className={invalid || check !== 'ok' ? formStyles.error : styles.hint} aria-live="polite">
        {invalid
          ? copy.cars.kmInvalid
          : check === 'lower'
            ? fill(copy.cars.kmLower, { km: last })
            : check === 'jump'
              ? fill(copy.cars.kmJump, { km: last })
              : lastKm > 0
                ? fill(copy.cars.lastKm, { km: last })
                : ''}
      </p>
    </div>
  )
}
