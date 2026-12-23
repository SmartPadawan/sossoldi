import { CarProfileIcon, WarningIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { Button } from '../components/Button'
import { copy } from '../copy/it'
import styles from './Deadlines.module.css'
import { formatDue, formatTimeLeft } from './format'
import { useCarAlerts, useMarkPaid } from './useCarAlerts'

/** Home: bollo, insurance, inspection and service due within a month, or late. Nothing otherwise. */
export function CarDeadlinesCard() {
  const alerts = useCarAlerts()
  const markPaid = useMarkPaid()
  if (alerts.length === 0) return null
  return (
    <section className={styles.alertCard} aria-labelledby="car-alerts">
      <h2 id="car-alerts" className={styles.alertTitle}>
        <CarProfileIcon size={26} weight="duotone" aria-hidden="true" />
        {copy.cars.alertTitle}
      </h2>
      <ul className={styles.list}>
        {alerts.map((alert) => (
          <li key={`${alert.car.id}-${alert.kind}`} className={styles.alert}>
            <Link to={`/altro/auto/${alert.car.id}`} className={styles.text}>
              <strong>
                {copy.cars.deadline[alert.kind]} · {alert.car.name}
              </strong>
              <span className={alert.level === 'overdue' ? styles.overdue : styles.muted}>
                {alert.level === 'overdue' && <WarningIcon size={16} weight="fill" aria-hidden="true" />}
                <span>{[formatDue(alert.due), formatTimeLeft(alert)].filter(Boolean).join(', ')}</span>
              </span>
            </Link>
            <Button variant="soft" onClick={() => markPaid(alert.car, alert.kind)}>
              {copy.cars.markPaid[alert.kind]}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
