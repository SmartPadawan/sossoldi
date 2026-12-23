import { CaretRightIcon, DotsSixVerticalIcon, LightningIcon, PlusIcon } from '@phosphor-icons/react'
import { AnimatePresence, Reorder, useDragControls } from 'motion/react'
import { useState, type KeyboardEvent } from 'react'
import { useCurrentUser } from '../../auth/auth-context'
import { CategoryIcon } from '../../categories/CategoryIcon'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { RowsSkeleton } from '../../components/Skeleton'
import { useToast } from '../../components/toast-context'
import { copy, fill } from '../../copy/it'
import { useData } from '../../data/data-context'
import { reorderShortcuts } from '../../data/shortcuts'
import type { Shortcut } from '../../data/types'
import { useUrlOverlay } from '../../hooks/useUrlOverlay'
import { formatCents } from '../../lib/money'
import { HOME_SHORTCUTS, ICON_SHORTCUTS, shortcutIcon, shortcutTarget } from '../../shortcuts/apply'
import { ShortcutEditSheet } from '../../shortcuts/ShortcutEditSheet'
import listStyles from '../CategoriesScreen.module.css'
import { SettingsPage } from './SettingsPage'
import styles from './ShortcutsScreen.module.css'

const NEW = 'nuova'

/** Local order while dragging; follows Firestore again when the saved list changes. */
function useLocalOrder(items: Shortcut[]) {
  const key = items.map((s) => `${s.id}:${s.order}`).join('|')
  const [local, setLocal] = useState<{ key: string; ids: string[] }>({ key, ids: items.map((s) => s.id) })
  const ids = local.key === key ? local.ids : items.map((s) => s.id)
  const byId = new Map(items.map((s) => [s.id, s]))
  const ordered = ids.map((id) => byId.get(id)).filter((s): s is Shortcut => s !== undefined)
  return { ids, ordered, setIds: (next: string[]) => setLocal({ key, ids: next }) }
}

interface RowProps {
  shortcut: Shortcut
  index: number
  ids: string[]
  setIds: (ids: string[]) => void
  onCommit: (ids: string[]) => void
  onOpen: () => void
}

function ShortcutRow({ shortcut, index, ids, setIds, onCommit, onOpen }: RowProps) {
  const controls = useDragControls()
  const { categoryById } = useData()
  const target = shortcutTarget(shortcut, categoryById)
  const path = target ? (target.sub ? `${target.main.name} › ${target.sub.name}` : target.main.name) : ''
  const amount = shortcut.amountCents === null ? copy.shortcuts.noAmount : formatCents(shortcut.amountCents)

  function onKeyDown(event: KeyboardEvent) {
    const at = ids.indexOf(shortcut.id)
    const to = event.key === 'ArrowUp' ? at - 1 : event.key === 'ArrowDown' ? at + 1 : -1
    if (to < 0 || to >= ids.length) return
    event.preventDefault()
    const next = [...ids]
    next.splice(at, 1)
    next.splice(to, 0, shortcut.id)
    setIds(next)
    onCommit(next)
  }

  return (
    <Reorder.Item
      value={shortcut.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={() => onCommit(ids)}
      className={listStyles.item}
      as="li"
    >
      <div className={listStyles.row}>
        <button
          type="button"
          className={listStyles.handle}
          onPointerDown={(event) => controls.start(event)}
          onKeyDown={onKeyDown}
          aria-label={fill(copy.shortcuts.reorder, { nome: shortcut.title })}
        >
          <DotsSixVerticalIcon size={22} weight="bold" aria-hidden="true" />
        </button>
        <button type="button" className={listStyles.open} onClick={onOpen}>
          <CategoryIcon icon={shortcutIcon(shortcut, target)} color={target?.main.color} size={40} />
          <span className={listStyles.text}>
            <span className={listStyles.name}>{shortcut.title}</span>
            <span className={listStyles.meta}>{path ? `${amount} · ${path}` : amount}</span>
            {index < HOME_SHORTCUTS && (
              <span className={styles.badges}>
                <span className={styles.badge}>{copy.shortcuts.inHome}</span>
                {index < ICON_SHORTCUTS && (
                  <span className={styles.badge}>{fill(copy.shortcuts.onIcon, { n: index + 1 })}</span>
                )}
              </span>
            )}
          </span>
          <CaretRightIcon size={18} aria-hidden="true" className={listStyles.chevron} />
        </button>
      </div>
    </Reorder.Item>
  )
}

/** Altro › Scorciatoie: ready-made expenses, in order of priority. */
export function ShortcutsScreen() {
  const user = useCurrentUser()
  const { shortcuts, shortcutsLoaded, ready } = useData()
  const { showToast } = useToast()
  const editor = useUrlOverlay('scorciatoia')
  const { ids, ordered, setIds } = useLocalOrder(shortcuts)
  const byId = new Map(ordered.map((s) => [s.id, s]))

  function commit(next: string[]) {
    const list = next.map((id) => byId.get(id)).filter((s): s is Shortcut => s !== undefined)
    reorderShortcuts(list, user.uid)?.catch(() => showToast(copy.expense.rejected, 'error'))
  }

  const target = editor.current
  const editing = target && target !== NEW ? (shortcuts.find((s) => s.id === target) ?? null) : null
  const sheetOpen = target === NEW || editing !== null

  return (
    <SettingsPage title={copy.shortcuts.title} intro={copy.shortcuts.intro}>
      <Button onClick={() => editor.open(NEW)} className={styles.add} disabled={!ready}>
        <PlusIcon size={20} weight="bold" aria-hidden="true" />
        {copy.shortcuts.add}
      </Button>

      {!shortcutsLoaded ? (
        <RowsSkeleton rows={3} />
      ) : shortcuts.length === 0 ? (
        <EmptyState
          icon={<LightningIcon size={48} weight="duotone" />}
          title={copy.shortcuts.title}
          line={copy.shortcuts.empty}
        />
      ) : (
        <Reorder.Group axis="y" values={ids} onReorder={setIds} className={listStyles.list} as="ul">
          {ordered.map((shortcut, index) => (
            <ShortcutRow
              key={shortcut.id}
              shortcut={shortcut}
              index={index}
              ids={ids}
              setIds={setIds}
              onCommit={commit}
              onOpen={() => editor.open(shortcut.id)}
            />
          ))}
        </Reorder.Group>
      )}

      <AnimatePresence>
        {sheetOpen && <ShortcutEditSheet key={target} shortcut={editing} onClose={editor.close} />}
      </AnimatePresence>
    </SettingsPage>
  )
}
