import {
  ChartDonutIcon,
  DotsThreeOutlineIcon,
  HouseIcon,
  ReceiptIcon,
} from '@phosphor-icons/react'
import { NavLink } from 'react-router'
import { copy } from '../copy/it'
import { AddButton } from '../fan/AddButton'
import { useUpdates } from '../updates/useUpdates'
import styles from './BottomNav.module.css'

const itemClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? `${styles.item} ${styles.active}` : styles.item

export function BottomNav() {
  const updates = useUpdates()
  return (
    <nav className={styles.nav} aria-label={copy.nav.label}>
      <ul className={styles.list}>
        <li>
          <NavLink to="/" end className={itemClass}>
            <HouseIcon size={26} aria-hidden="true" />
            {copy.nav.home}
          </NavLink>
        </li>
        <li>
          <NavLink to="/movimenti" className={itemClass}>
            <ReceiptIcon size={26} aria-hidden="true" />
            {copy.nav.movements}
          </NavLink>
        </li>
        <li className={styles.addWrap}>
          <AddButton />
        </li>
        <li>
          <NavLink to="/analisi" className={itemClass}>
            <ChartDonutIcon size={26} aria-hidden="true" />
            {copy.nav.analysis}
          </NavLink>
        </li>
        <li>
          <NavLink to="/altro" className={itemClass}>
            <DotsThreeOutlineIcon size={26} aria-hidden="true" />
            {copy.nav.more}
            {updates.length > 0 && <span className={styles.badge} role="img" aria-label={copy.news.badge} />}
          </NavLink>
        </li>
      </ul>
    </nav>
  )
}
