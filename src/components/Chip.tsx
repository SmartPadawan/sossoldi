import type { ButtonHTMLAttributes, ReactNode } from 'react'
import styles from './Chip.module.css'

interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean
  icon?: ReactNode
}

export function Chip({ selected = false, icon, className, children, ...rest }: ChipProps) {
  const classes = [styles.chip, selected && styles.selected, icon && styles.withIcon, className]
    .filter(Boolean)
    .join(' ')
  return (
    <button type="button" className={classes} aria-pressed={selected} {...rest}>
      {icon}
      {children}
    </button>
  )
}
