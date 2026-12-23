import { CalendarBlankIcon } from '@phosphor-icons/react'
import { Chip } from '../components/Chip'
import { copy } from '../copy/it'
import { formatShortDate } from '../lib/dates'
import styles from '../sheet/ExpenseForm.module.css'

interface DateChoiceProps {
  label: string
  value: string | null
  onChange: (value: string | null) => void
}

/** An optional date: the chip opens the phone's calendar, "Togli" empties it. */
export function DateChoice({ label, value, onChange }: DateChoiceProps) {
  return (
    <div className={styles.chips}>
      <label className={`${styles.dateChip} ${value ? styles.dateChipSelected : ''}`}>
        <CalendarBlankIcon size={20} aria-hidden="true" />
        <span>{value ? formatShortDate(value) : copy.cars.chooseDate}</span>
        <input
          type="date"
          className={styles.dateInput}
          value={value ?? ''}
          min="1980-01-01"
          max="2100-12-31"
          onChange={(event) => onChange(event.target.value || null)}
          aria-label={label}
        />
      </label>
      {value && <Chip onClick={() => onChange(null)}>{copy.cars.remove}</Chip>}
    </div>
  )
}
