import { CategoryIcon } from '../categories/CategoryIcon'
import { Chip } from '../components/Chip'
import { copy } from '../copy/it'
import { useData } from '../data/data-context'
import styles from '../sheet/ExpenseForm.module.css'

interface CarPickerProps {
  value: string | null
  onChange: (carId: string | null) => void
}

/** "Nessuna" and the cars in use (one no longer used only when already chosen). */
export function CarPicker({ value, onChange }: CarPickerProps) {
  const { cars } = useData()
  const shown = cars.filter((c) => c.endDate === null || c.id === value)
  return (
    <div className={styles.chips}>
      <Chip selected={value === null} onClick={() => onChange(null)}>
        {copy.cars.none}
      </Chip>
      {shown.map((car) => (
        <Chip
          key={car.id}
          selected={car.id === value}
          icon={<CategoryIcon icon={car.icon} color={car.color} size={32} />}
          onClick={() => onChange(car.id)}
        >
          {car.name}
        </Chip>
      ))}
    </div>
  )
}
