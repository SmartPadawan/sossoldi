import { ArrowRightIcon } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { Button } from '../components/Button'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { setCategoryIcons } from '../data/categories'
import { useData } from '../data/data-context'
import { CategoryIcon } from './CategoryIcon'
import { suggestIcon } from './iconMeta'
import styles from './IconSuggestionsSheet.module.css'

/**
 * "Suggerisci icone": for every category and subcategory, the icon its name
 * suggests (when different from the current one). All ticked; untick the
 * ones to keep as they are, then apply.
 */
export function IconSuggestionsSheet({ onClose }: { onClose: () => void }) {
  const user = useCurrentUser()
  const { mainCategories, subcategoriesOf } = useData()
  const { showToast } = useToast()

  const rows = useMemo(() => {
    const list = mainCategories.flatMap((main) => [
      { category: main, color: main.color, sub: false },
      ...subcategoriesOf(main.id).map((s) => ({ category: s, color: main.color, sub: true })),
    ])
    return list
      .map((row) => ({ ...row, suggested: suggestIcon(row.category.name) }))
      .filter(
        (row): row is typeof row & { suggested: string } =>
          row.suggested !== null && row.suggested !== row.category.icon,
      )
  }, [mainCategories, subcategoriesOf])
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  const chosen = rows.filter((row) => !skipped.has(row.category.id))

  function apply() {
    setCategoryIcons(
      chosen.map((row) => ({ id: row.category.id, icon: row.suggested })),
      user.uid,
    ).catch((error: unknown) => {
      console.warn('Icon update rejected', error)
      showToast(copy.expense.rejected, 'error')
    })
    showToast(fill(copy.categories.iconsApplied, { n: chosen.length }), 'success')
    onClose()
  }

  return (
    <Sheet
      title={copy.categories.suggestIcons}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        rows.length > 0 && (
          <Button block onClick={apply} disabled={chosen.length === 0}>
            {fill(copy.categories.applyIcons, { n: chosen.length })}
          </Button>
        )
      }
    >
      {rows.length === 0 ? (
        <p className={styles.hint}>{copy.categories.iconsAllGood}</p>
      ) : (
        <>
          <p className={styles.hint}>{copy.categories.suggestIconsHint}</p>
          <ul className={styles.list}>
            {rows.map((row) => {
              const on = !skipped.has(row.category.id)
              return (
                <li key={row.category.id}>
                  <label className={`${styles.row} ${row.sub ? styles.sub : ''}`}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        setSkipped((current) => {
                          const next = new Set(current)
                          if (on) next.add(row.category.id)
                          else next.delete(row.category.id)
                          return next
                        })
                      }
                    />
                    <span className={styles.name}>{row.category.name}</span>
                    <span className={styles.icons} aria-hidden="true">
                      <CategoryIcon icon={row.category.icon} color={row.color} size={32} />
                      <ArrowRightIcon size={16} />
                      <CategoryIcon icon={row.suggested} color={row.color} size={32} />
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </Sheet>
  )
}
