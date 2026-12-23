import { createPortal } from 'react-dom'
import { Sheet } from '../components/Sheet'
import { copy } from '../copy/it'
import { useData } from '../data/data-context'
import type { Category } from '../data/types'
import { CategoryIcon } from './CategoryIcon'
import styles from './CategoryTargetSheet.module.css'

interface CategoryTargetSheetProps {
  title: string
  /** Main categories only (merging a main category, moving a subcategory). */
  mainOnly: boolean
  /** The category being merged or moved: never a choice. */
  exclude: Category
  onChoose: (target: Category) => void
  onClose: () => void
}

/** Where to merge or move a category: main categories, with their subcategories unless `mainOnly`. */
export function CategoryTargetSheet({ title, mainOnly, exclude, onChoose, onClose }: CategoryTargetSheetProps) {
  const { mainCategories, subcategoriesOf } = useData()
  // Moving a subcategory: not under the main category it already has.
  const mains = mainCategories.filter((c) => c.id !== exclude.id && !(mainOnly && c.id === exclude.parentId))

  return createPortal(
    <Sheet title={title} closeLabel={copy.expense.close} onClose={onClose}>
      <ul className={styles.list}>
        {mains.map((main) => (
          <li key={main.id}>
            <button type="button" className={styles.item} onClick={() => onChoose(main)}>
              <CategoryIcon icon={main.icon} color={main.color} size={36} />
              <span className={styles.name}>{main.name}</span>
            </button>
            {!mainOnly && (
              <ul className={styles.subs}>
                {subcategoriesOf(main.id)
                  .filter((s) => s.id !== exclude.id)
                  .map((sub) => (
                    <li key={sub.id}>
                      <button type="button" className={`${styles.item} ${styles.sub}`} onClick={() => onChoose(sub)}>
                        <CategoryIcon icon={sub.icon} color={main.color} size={28} />
                        <span className={styles.name}>{sub.name}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Sheet>,
    document.body,
  )
}
