import { ScalesIcon } from '@phosphor-icons/react'
import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { balancesReminderYear } from './bilancio'
import styles from './BalancesReminderCard.module.css'

/**
 * Home, from 31 December to the end of January: write down the balances at
 * 31 December (Altro › Bilancio). Gone for both phones once one saves them.
 */
export function BalancesReminderCard() {
  const { today, balancesByYear, balancesLoaded } = useData()
  const navigate = useNavigate()
  const year = balancesLoaded ? balancesReminderYear(today, (y) => balancesByYear.has(y)) : null
  if (year === null) return null
  // Without the year before, these are the starting point.
  const first = !balancesByYear.has(year - 1)
  return (
    <section className={styles.card} aria-labelledby="balances-reminder">
      <h2 id="balances-reminder" className={styles.title}>
        <ScalesIcon size={26} weight="duotone" aria-hidden="true" />
        {copy.bilancio.reminderTitle}
      </h2>
      <p className={styles.line}>
        {first
          ? fill(copy.bilancio.reminderFirst, { prossimo: year + 1 })
          : fill(copy.bilancio.reminderLine, { anno: year })}
      </p>
      <Button className={styles.button} onClick={() => void navigate(`/altro/bilancio?saldi=${year}`)}>
        {copy.bilancio.dueButton}
      </Button>
    </section>
  )
}
