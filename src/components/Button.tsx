import type { ButtonHTMLAttributes, Ref } from 'react'
import styles from './Button.module.css'

type Variant = 'primary' | 'accent' | 'ghost' | 'soft'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  block?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'primary', block, className, type = 'button', ...rest }: ButtonProps) {
  const classes = [styles.button, styles[variant], block && styles.block, className]
    .filter(Boolean)
    .join(' ')
  return <button type={type} className={classes} {...rest} />
}
