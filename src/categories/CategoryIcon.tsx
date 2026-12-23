import type { CSSProperties } from 'react'
import { categoryColor } from './palette'
import { iconFrom, useCategoryIcons } from './useCategoryIcons'
import styles from './CategoryIcon.module.css'

interface CategoryIconProps {
  icon: string | null | undefined
  color: string | null | undefined
  size?: number
}

/** Duotone category icon on a soft tinted circle. */
export function CategoryIcon({ icon, color, size = 40 }: CategoryIconProps) {
  const catalog = useCategoryIcons()
  const markup = catalog ? iconFrom(catalog, icon) : undefined
  const glyph = Math.round(size * 0.55)
  const style = { width: size, height: size, '--cat': categoryColor(color) } as CSSProperties
  return (
    <span className={styles.icon} style={style} aria-hidden="true">
      {markup && (
        // Markup generated at build time from Phosphor Icons (iconCatalog.ts), never from user data.
        <svg
          width={glyph}
          height={glyph}
          viewBox="0 0 256 256"
          fill="currentColor"
          dangerouslySetInnerHTML={{ __html: markup }}
        />
      )}
    </span>
  )
}
