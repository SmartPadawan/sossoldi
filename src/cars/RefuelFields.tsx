import { useId } from 'react'
import { Chip } from '../components/Chip'
import { Switch } from '../components/Switch'
import { copy } from '../copy/it'
import type { Car } from '../data/types'
import formStyles from '../sheet/ExpenseForm.module.css'
import type { CarDraft, ResolvedCarDraft } from './draft'
import { ENERGY_UNIT, FUEL_ENERGIES } from './fuels'
import { KmField } from './KmField'
import styles from './RefuelFields.module.css'

interface RefuelFieldsProps {
  car: Car
  draft: CarDraft
  resolved: ResolvedCarDraft
  /** Highest reading known before this refuel. */
  lastKm: number
  onChange: (change: Partial<CarDraft>) => void
}

/** Km, litres (or price) and "Pieno" of a refuel, inside the expense sheet. All optional. */
export function RefuelFields({ car, draft, resolved, lastKm, onChange }: RefuelFieldsProps) {
  const ids = { quantity: useId(), price: useId(), hint: useId() }
  const energies = FUEL_ENERGIES[car.fuel]
  const energy = resolved.refuel?.energy ?? energies[0]
  const unit = ENERGY_UNIT[energy]

  return (
    <>
      {(energies.length > 1 || !energies.includes(energy)) && (
        <fieldset className={formStyles.fieldset}>
          <legend className={formStyles.label}>{copy.cars.energy}</legend>
          <div className={formStyles.chips}>
            {[...new Set([...energies, energy])].map((e) => (
              <Chip key={e} selected={e === energy} onClick={() => onChange({ energy: e })}>
                {copy.cars.energies[e]}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}

      <KmField
        value={draft.km}
        km={resolved.odometerKm}
        invalid={resolved.kmInvalid}
        lastKm={lastKm}
        onChange={(km) => onChange({ km })}
      />

      <div className={formStyles.field}>
        <div className={styles.pair}>
          <div className={formStyles.field}>
            <label htmlFor={ids.quantity} className={formStyles.label}>
              {copy.cars.quantity[unit]}
            </label>
            <input
              id={ids.quantity}
              className={`${formStyles.input} ${draft.typed === 'price' ? styles.derived : ''}`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={resolved.quantityText}
              onChange={(event) => onChange({ typed: 'quantity', text: event.target.value })}
              aria-invalid={resolved.quantityInvalid && draft.typed === 'quantity'}
              aria-describedby={ids.hint}
            />
          </div>
          <div className={formStyles.field}>
            <label htmlFor={ids.price} className={formStyles.label}>
              {copy.cars.price[unit]}
            </label>
            <input
              id={ids.price}
              className={`${formStyles.input} ${draft.typed === 'quantity' ? styles.derived : ''}`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,000"
              value={resolved.priceText}
              onChange={(event) => onChange({ typed: 'price', text: event.target.value })}
              aria-invalid={resolved.quantityInvalid && draft.typed === 'price'}
              aria-describedby={ids.hint}
            />
          </div>
        </div>
        <p id={ids.hint} className={resolved.quantityInvalid ? formStyles.error : styles.hint}>
          {resolved.quantityInvalid ? copy.cars.quantityInvalid : copy.cars.quantityHint}
        </p>
      </div>

      <Switch
        label={energy === 'electricity' ? copy.cars.fullCharge : copy.cars.full}
        hint={energy === 'electricity' ? copy.cars.fullChargeHint : copy.cars.fullHint}
        checked={draft.full}
        onChange={(full) => onChange({ full })}
      />
    </>
  )
}
