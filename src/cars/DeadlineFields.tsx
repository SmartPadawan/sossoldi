import { useId } from 'react'
import { Chip } from '../components/Chip'
import { copy } from '../copy/it'
import { CAR_DEADLINES } from '../data/types'
import formStyles from '../sheet/ExpenseForm.module.css'
import { DateChoice } from './DateChoice'
import type { CarDraft, ResolvedDeadline } from './draft'
import { KmField } from './KmField'
import styles from './RefuelFields.module.css'

interface DeadlineFieldsProps {
  draft: CarDraft
  resolved: ResolvedDeadline
  lastKm: number
  onChange: (change: Partial<CarDraft>) => void
}

/** Whether a car expense paid bollo, insurance, inspection or service, and when the next one is. */
export function DeadlineFields({ draft, resolved, lastKm, onChange }: DeadlineFieldsProps) {
  const kmId = useId()
  const { kind, next } = resolved
  const dateLabel = kind === 'service' ? copy.cars.nextServiceDate : copy.cars.nextDate
  return (
    <>
      <fieldset className={formStyles.fieldset}>
        <legend className={formStyles.label}>{copy.cars.paysFor}</legend>
        <div className={formStyles.chips}>
          {[null, ...CAR_DEADLINES].map((option) => (
            <Chip
              key={option ?? 'none'}
              selected={kind === option}
              // Another kind has its own next deadline.
              onClick={() => onChange({ deadline: option, nextDate: undefined, nextKm: undefined })}
            >
              {option ? copy.cars.deadline[option] : copy.cars.paysForNone}
            </Chip>
          ))}
        </div>
      </fieldset>

      {(kind === 'service' || kind === 'inspection') && (
        <KmField
          value={draft.km}
          km={resolved.odometerKm}
          invalid={resolved.kmInvalid}
          lastKm={lastKm}
          onChange={(km) => onChange({ km })}
        />
      )}

      {kind && !next && <p className={styles.hint}>{copy.cars.alreadyMoved}</p>}
      {next && (
        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{dateLabel}</legend>
          <DateChoice label={dateLabel} value={next.date} onChange={(nextDate) => onChange({ nextDate })} />
          {kind === 'service' && (
            <label htmlFor={kmId} className={formStyles.field}>
              <span className={formStyles.label}>{copy.cars.nextServiceKm}</span>
              <input
                id={kmId}
                className={formStyles.input}
                inputMode="numeric"
                autoComplete="off"
                placeholder={copy.cars.kmPlaceholder}
                value={resolved.nextKmText}
                aria-invalid={resolved.nextKmInvalid}
                onChange={(event) => onChange({ nextKm: event.target.value })}
              />
              {resolved.nextKmInvalid && <span className={formStyles.error}>{copy.cars.kmInvalid}</span>}
            </label>
          )}
          <p className={styles.hint}>{copy.cars.nextHint}</p>
        </fieldset>
      )}
    </>
  )
}
