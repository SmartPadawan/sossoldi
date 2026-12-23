import { CalendarCheckIcon, ShieldCheckIcon, StampIcon, WarningIcon, WrenchIcon } from '@phosphor-icons/react'
import { Button } from '../components/Button'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { CAR_DEADLINES, type Car, type Expense } from '../data/types'
import { formatShortDate } from '../lib/dates'
import { formatCents } from '../lib/money'
import { deadlineStatus, lastPayment } from './deadlines'
import styles from './Deadlines.module.css'
import { formatDue, formatTimeLeft } from './format'
import type { CarStats } from './stats'
import { useMarkPaid } from './useCarAlerts'

const ICONS = { tax: StampIcon, insurance: ShieldCheckIcon, inspection: CalendarCheckIcon, service: WrenchIcon }

interface CarDeadlinesSectionProps {
  car: Car
  /** Linked to the car, of any date. */
  expenses: Expense[]
  stats: CarStats
  onEdit: () => void
}

/** The car's page: each deadline, how long is left, and when it was last paid or done. */
export function CarDeadlinesSection({ car, expenses, stats, onEdit }: CarDeadlinesSectionProps) {
  const { today } = useData()
  const markPaid = useMarkPaid()
  const rows = CAR_DEADLINES.map((kind) => ({
    ...deadlineStatus(car.deadlines, kind, today, { km: stats.currentKm, perMonth: stats.kmPerMonth }),
    last: lastPayment(expenses, car.id, kind),
  }))
  const anySet = rows.some((r) => r.level !== 'none')
  return (
    <section className={styles.card} aria-labelledby="car-deadlines">
      <h2 id="car-deadlines" className={styles.title}>
        {copy.cars.deadlines}
      </h2>
      {!anySet && <p className={styles.muted}>{copy.cars.deadlineIntro}</p>}
      <ul className={styles.list}>
        {rows.map((row) => {
          const Icon = ICONS[row.kind]
          const urgent = row.level === 'overdue' || row.level === 'soon'
          const left = formatTimeLeft(row)
          return (
            <li key={row.kind} className={styles.row}>
              <Icon size={24} weight="duotone" aria-hidden="true" />
              <div className={styles.text}>
                <strong>
                  {copy.cars.deadline[row.kind]}
                  {row.kind === 'insurance' && car.deadlines.insurer && ` · ${car.deadlines.insurer}`}
                </strong>
                <span className={styles.muted}>{formatDue(row.due)}</span>
                {left && (
                  <span className={row.level === 'overdue' ? styles.overdue : urgent ? styles.soon : styles.muted}>
                    {urgent && <WarningIcon size={16} weight="fill" aria-hidden="true" />}
                    <span>{left}</span>
                  </span>
                )}
                {row.last && (
                  <span className={styles.muted}>
                    {fill(copy.cars.deadlinePaid[row.kind], {
                      data: formatShortDate(row.last.date),
                      importo: formatCents(row.last.amountCents),
                    })}
                  </span>
                )}
                {urgent && (
                  <Button variant="soft" className={styles.mark} onClick={() => markPaid(car, row.kind, row.last)}>
                    {copy.cars.markPaid[row.kind]}
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <Button variant="soft" className={styles.mark} onClick={onEdit}>
        {anySet ? copy.cars.deadlineEdit : copy.cars.deadlineSet}
      </Button>
    </section>
  )
}
