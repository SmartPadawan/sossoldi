import { CaretRightIcon, type Icon } from '@phosphor-icons/react'
import { useId } from 'react'
import { Link } from 'react-router'
import styles from '../MoreScreen.module.css'

export interface MenuItem {
  to: string
  icon: Icon
  title: string
  hint?: string
}

/** A titled card of links, one row each. New pages under Altro are one more item. */
export function MenuGroup({ title, items }: { title?: string; items: readonly MenuItem[] }) {
  const id = useId()
  return (
    <section className={styles.group} aria-labelledby={title ? id : undefined}>
      {title && (
        <h2 id={id} className={styles.groupTitle}>
          {title}
        </h2>
      )}
      <ul className={styles.rows}>
        {items.map(({ to, icon: ItemIcon, title: itemTitle, hint }) => (
          <li key={to}>
            <Link to={to} className={styles.row}>
              <ItemIcon size={26} weight="duotone" aria-hidden="true" />
              <span className={styles.menuText}>
                <strong>{itemTitle}</strong>
                {hint && <span className={styles.muted}>{hint}</span>}
              </span>
              <CaretRightIcon size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
