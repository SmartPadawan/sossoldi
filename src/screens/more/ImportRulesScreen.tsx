import { TrashIcon, WarningIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useCallback, useEffect, useId, useState } from 'react'
import { useCurrentUser } from '../../auth/auth-context'
import { CategoryIcon } from '../../categories/CategoryIcon'
import { Button } from '../../components/Button'
import { Skeleton } from '../../components/Skeleton'
import { useToast } from '../../components/toast-context'
import { copy, fill } from '../../copy/it'
import { useData } from '../../data/data-context'
import { deleteImportRule, loadImportRules, saveImportRule } from '../../data/imports'
import type { Category } from '../../data/types'
import { BulkEditSheet } from '../../expenses/BulkEditSheet'
import type { ImportRule } from '../../import/plan'
import { normalizeText } from '../../lib/text'
import styles from '../MoreScreen.module.css'
import { SettingsPage } from './SettingsPage'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; rules: ImportRule[] }

/** Where a rule sends its shop, or null when that category is gone (merged, deleted). */
function target(rule: ImportRule, categoryById: ReadonlyMap<string, Category>) {
  const main = categoryById.get(rule.categoryId)
  if (!main || main.parentId !== null) return null
  const sub = rule.subcategoryId ? categoryById.get(rule.subcategoryId) : undefined
  return { main, sub: sub?.parentId === main.id ? sub : undefined }
}

/** Altro › Regole dell'import: shop → category, learned from the imports; change or remove. */
export function ImportRulesScreen() {
  const user = useCurrentUser()
  const { categoryById } = useData()
  const { showToast } = useToast()
  const searchId = useId()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<ImportRule | null>(null)

  const load = useCallback(() => {
    setState({ status: 'loading' })
    loadImportRules()
      .then((rules) => setState({ status: 'ready', rules: [...rules.values()] }))
      .catch((error: unknown) => {
        console.warn('Import rules failed', error)
        setState({ status: 'error' })
      })
  }, [])

  useEffect(() => {
    // Async fetch: state is set when Firestore answers.
    // oxlint-disable-next-line react/set-state-in-effect
    load()
  }, [load])

  function replace(key: string, next: ImportRule | null) {
    setState((current) =>
      current.status === 'ready'
        ? {
            status: 'ready',
            rules: next
              ? current.rules.map((r) => (r.key === key ? next : r))
              : current.rules.filter((r) => r.key !== key),
          }
        : current,
    )
  }

  function rejected(error: unknown) {
    console.warn('Rule write rejected', error)
    showToast(copy.expense.rejected, 'error')
    load()
  }

  function remove(rule: ImportRule) {
    replace(rule.key, null)
    deleteImportRule(rule.key).catch(rejected)
    showToast(copy.importRules.removed, 'info', {
      label: copy.expense.undo,
      onAction: () => {
        setState((current) =>
          current.status === 'ready' && !current.rules.some((r) => r.key === rule.key)
            ? { status: 'ready', rules: [...current.rules, rule] }
            : current,
        )
        saveImportRule(rule, user.uid).catch(rejected)
      },
    })
  }

  const needle = normalizeText(search)
  const rules =
    state.status === 'ready'
      ? state.rules
          .filter((r) => !needle || normalizeText(`${r.title} ${r.key}`).includes(needle))
          // Broken ones first, then by name.
          .sort(
            (a, b) =>
              Number(target(b, categoryById) === null) - Number(target(a, categoryById) === null) ||
              a.title.localeCompare(b.title, 'it'),
          )
      : []

  return (
    <SettingsPage title={copy.importRules.title} intro={copy.importRules.intro}>
      {state.status === 'loading' && <Skeleton width="100%" height={240} />}
      {state.status === 'error' && (
        <section className={styles.card}>
          <p className={styles.muted}>{copy.importRules.loadFailed}</p>
          <Button variant="soft" onClick={load}>
            {copy.importRules.retry}
          </Button>
        </section>
      )}
      {state.status === 'ready' && state.rules.length === 0 && <p className={styles.muted}>{copy.importRules.empty}</p>}
      {state.status === 'ready' && state.rules.length > 0 && (
        <>
          <label htmlFor={searchId} className="visually-hidden">
            {copy.importRules.search}
          </label>
          <input
            id={searchId}
            type="search"
            className={styles.search}
            placeholder={copy.importRules.search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <p className={styles.muted}>{fill(copy.importRules.count, { n: state.rules.length })}</p>
          {rules.length === 0 ? (
            <p className={styles.muted}>{copy.importRules.noMatch}</p>
          ) : (
            <ul className={styles.rows}>
              {rules.map((rule) => {
                const t = target(rule, categoryById)
                return (
                  <li key={rule.key} className={styles.ruleRow}>
                    <button
                      type="button"
                      className={styles.ruleCategory}
                      aria-label={fill(copy.importRules.change, { nome: rule.title })}
                      onClick={() => setEditing(rule)}
                    >
                      {t ? (
                        <CategoryIcon icon={t.sub?.icon ?? t.main.icon} color={t.main.color} size={32} />
                      ) : (
                        <WarningIcon size={32} weight="duotone" className={styles.warning} aria-hidden="true" />
                      )}
                      <span className={styles.ruleText}>
                        <strong>{rule.title}</strong>
                        {t ? (
                          <span className={styles.muted}>{t.sub ? `${t.main.name} › ${t.sub.name}` : t.main.name}</span>
                        ) : (
                          <span className={styles.warning}>{copy.importRules.toReview}</span>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={fill(copy.importRules.remove, { nome: rule.title })}
                      onClick={() => remove(rule)}
                    >
                      <TrashIcon size={20} aria-hidden="true" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
      <AnimatePresence>
        {editing && (
          <BulkEditSheet
            mode="category"
            allowNewSubcategory
            onClose={() => setEditing(null)}
            onApply={(change) => {
              if ('categoryId' in change) {
                const next = { ...editing, categoryId: change.categoryId, subcategoryId: change.subcategoryId }
                replace(editing.key, next)
                saveImportRule(next, user.uid).catch(rejected)
                showToast(copy.importRules.saved, 'success')
              }
              setEditing(null)
            }}
          />
        )}
      </AnimatePresence>
    </SettingsPage>
  )
}
