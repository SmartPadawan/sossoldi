import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useId, useMemo, useState } from 'react'
import { copy, fill } from '../copy/it'
import { CategoryIcon } from './CategoryIcon'
import { ICON_GROUPS, iconMatchesSearch } from './iconMeta'
import styles from './IconPicker.module.css'

interface IconPickerProps {
  value: string
  color: string | null | undefined
  onChange: (icon: string) => void
}

/** Icons by group, with a search on their Italian names and words ("pizza", "bollette"). */
export function IconPicker({ value, color, onChange }: IconPickerProps) {
  const searchId = useId()
  const [search, setSearch] = useState('')
  const groups = useMemo(
    () =>
      ICON_GROUPS.map((g) => ({ ...g, icons: g.icons.filter((icon) => iconMatchesSearch(icon, search)) })).filter(
        (g) => g.icons.length > 0,
      ),
    [search],
  )

  return (
    <div className={styles.picker}>
      <label className={styles.search} htmlFor={searchId}>
        <MagnifyingGlassIcon size={18} aria-hidden="true" />
        <input
          id={searchId}
          type="search"
          value={search}
          placeholder={copy.categories.iconSearch}
          aria-label={copy.categories.iconSearch}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className={styles.scroll}>
        {groups.length === 0 && <p className={styles.empty}>{copy.categories.iconNone}</p>}
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label}>
            <h3 className={styles.group}>{group.label}</h3>
            <div className={styles.grid}>
              {group.icons.map((icon) => (
                <button
                  key={icon.key}
                  type="button"
                  className={styles.icon}
                  aria-pressed={value === icon.key}
                  aria-label={fill(copy.categories.iconLabel, { nome: icon.label })}
                  title={icon.label}
                  onClick={() => onChange(icon.key)}
                >
                  <CategoryIcon icon={icon.key} color={color} size={40} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
