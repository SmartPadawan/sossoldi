import {
  CaretLeftIcon,
  CaretRightIcon,
  DotsSixVerticalIcon,
  MagicWandIcon,
  PlusIcon,
  WifiSlashIcon,
} from '@phosphor-icons/react'
import { AnimatePresence, Reorder, useDragControls } from 'motion/react'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryEditSheet } from '../categories/CategoryEditSheet'
import { CategoryIcon } from '../categories/CategoryIcon'
import { IconSuggestionsSheet } from '../categories/IconSuggestionsSheet'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { RowsSkeleton } from '../components/Skeleton'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { reorderCategories } from '../data/categories'
import { useData } from '../data/data-context'
import type { Category } from '../data/types'
import { useUrlOverlay } from '../hooks/useUrlOverlay'
import { formatCents } from '../lib/money'
import styles from './CategoriesScreen.module.css'

const NEW = 'nuova'

/**
 * Local order while dragging; follows Firestore again as soon as the saved
 * order (or the set of categories) changes.
 */
function useLocalOrder(items: Category[]) {
  const key = items.map((c) => c.id).join('|')
  const [local, setLocal] = useState<{ key: string; ids: string[] }>({ key, ids: items.map((c) => c.id) })
  const ids = local.key === key ? local.ids : items.map((c) => c.id)
  const byId = new Map(items.map((c) => [c.id, c]))
  const ordered = ids.map((id) => byId.get(id)).filter((c): c is Category => c !== undefined)
  return { ids, ordered, setIds: (next: string[]) => setLocal({ key, ids: next }) }
}

interface SortableRowProps {
  category: Category
  ids: string[]
  setIds: (ids: string[]) => void
  onCommit: (ids: string[]) => void
  children: ReactNode
  nested?: ReactNode
}

function SortableRow({ category, ids, setIds, onCommit, children, nested }: SortableRowProps) {
  const controls = useDragControls()

  function onKeyDown(event: KeyboardEvent) {
    const index = ids.indexOf(category.id)
    const target = event.key === 'ArrowUp' ? index - 1 : event.key === 'ArrowDown' ? index + 1 : -1
    if (target < 0 || target >= ids.length) return
    event.preventDefault()
    const next = [...ids]
    next.splice(index, 1)
    next.splice(target, 0, category.id)
    setIds(next)
    onCommit(next)
  }

  return (
    <Reorder.Item
      value={category.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={() => onCommit(ids)}
      className={styles.item}
      as="li"
    >
      <div className={styles.row}>
        <button
          type="button"
          className={styles.handle}
          onPointerDown={(event) => controls.start(event)}
          onKeyDown={onKeyDown}
          aria-label={fill(copy.categories.reorder, { nome: category.name })}
        >
          <DotsSixVerticalIcon size={22} weight="bold" aria-hidden="true" />
        </button>
        {children}
      </div>
      {nested}
    </Reorder.Item>
  )
}

function RowContent({ category, sub, onOpen }: { category: Category; sub?: boolean; onOpen: () => void }) {
  const { categoryById } = useData()
  const color = sub ? categoryById.get(category.parentId ?? '')?.color : category.color
  return (
    <button type="button" className={styles.open} onClick={onOpen}>
      <CategoryIcon icon={category.icon} color={color} size={sub ? 32 : 40} />
      <span className={styles.text}>
        <span className={sub ? styles.subName : styles.name}>{category.name}</span>
        {!sub && (
          <span className={styles.meta}>
            {category.budgetMonthlyCents
              ? fill(copy.categories.budgetShort, { importo: formatCents(category.budgetMonthlyCents) })
              : copy.categories.budgetNone}
            {category.outOfTotals && ` · ${copy.categories.outOfTotalsShort}`}
          </span>
        )}
        {sub && category.outOfTotals && <span className={styles.meta}>{copy.categories.outOfTotalsShort}</span>}
      </span>
      <CaretRightIcon size={18} aria-hidden="true" className={styles.chevron} />
    </button>
  )
}

function SubList({ parent, onOpen, onAdd, onCommit }: {
  parent: Category
  onOpen: (id: string) => void
  onAdd: () => void
  onCommit: (ordered: Category[]) => void
}) {
  const { subcategoriesOf } = useData()
  const { ids, ordered, setIds } = useLocalOrder(subcategoriesOf(parent.id))
  const byId = new Map(ordered.map((c) => [c.id, c]))
  return (
    <div className={styles.subs}>
      <Reorder.Group axis="y" values={ids} onReorder={setIds} className={styles.list} as="ul">
        {ordered.map((sub) => (
          <SortableRow
            key={sub.id}
            category={sub}
            ids={ids}
            setIds={setIds}
            onCommit={(next) => onCommit(next.map((id) => byId.get(id)!).filter(Boolean))}
          >
            <RowContent category={sub} sub onOpen={() => onOpen(sub.id)} />
          </SortableRow>
        ))}
      </Reorder.Group>
      <button type="button" className={styles.addSub} onClick={onAdd}>
        <PlusIcon size={16} aria-hidden="true" />
        {copy.categories.addSub}
      </button>
    </div>
  )
}

export function CategoriesScreen() {
  const user = useCurrentUser()
  const { mainCategories, categoryById, ready, needsNetwork } = useData()
  const { showToast } = useToast()
  const editor = useUrlOverlay('categoria')
  const suggestions = useUrlOverlay('icone')

  const sortable = mainCategories.filter((c) => !c.isSystem)
  const system = mainCategories.filter((c) => c.isSystem)
  const { ids, ordered, setIds } = useLocalOrder(sortable)
  const byId = new Map(ordered.map((c) => [c.id, c]))

  function commit(orderedCategories: Category[]) {
    reorderCategories(orderedCategories, user.uid)?.catch(() => showToast(copy.expense.rejected, 'error'))
  }

  // ?categoria=<id> | nuova | nuova:<parentId>
  const target = editor.current
  const creatingUnder = target?.startsWith(`${NEW}:`) ? categoryById.get(target.slice(NEW.length + 1)) ?? null : null
  const editing = target && !target.startsWith(NEW) ? categoryById.get(target) ?? null : null
  const sheetOpen = target === NEW || creatingUnder !== null || editing !== null

  return (
    <Screen>
      <Link to="/altro" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.categories.back}
      </Link>
      <h1 className={styles.title}>{copy.categories.title}</h1>
      <p className={styles.intro}>{copy.categories.intro}</p>

      {!ready &&
        (needsNetwork ? (
          <EmptyState
            icon={<WifiSlashIcon size={48} weight="duotone" />}
            title={copy.categories.title}
            line={copy.expense.needsNetwork}
          />
        ) : (
          <RowsSkeleton rows={5} />
        ))}

      <Button onClick={() => editor.open(NEW)} className={styles.add} disabled={!ready}>
        <PlusIcon size={20} weight="bold" aria-hidden="true" />
        {copy.categories.add}
      </Button>
      <Button variant="soft" onClick={() => suggestions.open('1')} className={styles.add} disabled={!ready}>
        <MagicWandIcon size={20} aria-hidden="true" />
        {copy.categories.suggestIcons}
      </Button>

      <Reorder.Group axis="y" values={ids} onReorder={setIds} className={styles.list} as="ul">
        {ordered.map((main) => (
          <SortableRow
            key={main.id}
            category={main}
            ids={ids}
            setIds={setIds}
            onCommit={(next) => commit(next.map((id) => byId.get(id)!).filter(Boolean))}
            nested={
              <SubList
                parent={main}
                onOpen={(id) => editor.open(id)}
                onAdd={() => editor.open(`${NEW}:${main.id}`)}
                onCommit={commit}
              />
            }
          >
            <RowContent category={main} onOpen={() => editor.open(main.id)} />
          </SortableRow>
        ))}
      </Reorder.Group>

      {system.map((main) => (
        <div key={main.id} className={`${styles.item} ${styles.fixed}`}>
          <div className={styles.row}>
            <span className={styles.handleSpacer} aria-hidden="true" />
            <RowContent category={main} onOpen={() => editor.open(main.id)} />
          </div>
        </div>
      ))}

      <AnimatePresence>
        {suggestions.current && <IconSuggestionsSheet onClose={suggestions.close} />}
        {sheetOpen && (
          <CategoryEditSheet
            key={target}
            category={editing}
            parent={creatingUnder}
            onClose={editor.close}
          />
        )}
      </AnimatePresence>
    </Screen>
  )
}
