import { ArrowBendDownRightIcon, ArrowsMergeIcon, TrashIcon, XIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useId, useState, type CSSProperties } from 'react'
import { ANIMATIONS, DEFAULT_ANIMATION } from '../animations/manifest'
import { useCurrentUser } from '../auth/auth-context'
import { ownCarRelation } from '../cars/relation'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'
import { Switch } from '../components/Switch'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { photosEnabled } from '../firebase/config'
import {
  createCategory,
  executeCategoryDeletion,
  planCategoryDeletion,
  planCategoryMergeOrMove,
  updateCategory,
  type DeletionPlan,
} from '../data/categories'
import { useData } from '../data/data-context'
import type { CarRelation, Category, CategorySpecial } from '../data/types'
import { ownSpecial } from '../expenses/taxAndWarranty'
import { centsToInput, parseAmountToCents } from '../lib/money'
import { CategoryIcon } from './CategoryIcon'
import { CategoryTargetSheet } from './CategoryTargetSheet'
import { IconPicker } from './IconPicker'
import { suggestIcon } from './iconMeta'
import { FALLBACK_ICON } from './useCategoryIcons'
import { CATEGORY_COLORS, categoryColor } from './palette'
import styles from './CategoryEditSheet.module.css'


interface CategoryEditSheetProps {
  /** Editing this one, or creating when null. */
  category: Category | null
  /** Parent when creating a subcategory. */
  parent: Category | null
  onClose: () => void
}

/** Singular / plural / none variant of a message. */
function byCount<T>(n: number, none: T, one: T, many: T): T {
  return n === 0 ? none : n === 1 ? one : many
}

export function CategoryEditSheet({ category, parent, onClose }: CategoryEditSheetProps) {
  const user = useCurrentUser()
  const { mainCategories, subcategoriesOf, categoryById } = useData()
  const { showToast } = useToast()
  const ids = { name: useId(), budget: useId(), threshold: useId() }

  const effectiveParent = parent ?? (category?.parentId ? categoryById.get(category.parentId) ?? null : null)
  const isMain = effectiveParent === null
  const [name, setName] = useState(category?.name ?? '')
  const [icon, setIcon] = useState(category?.icon ?? FALLBACK_ICON)
  // A new category gets the icon its name suggests, until one is picked by hand.
  const [iconPicked, setIconPicked] = useState(category !== null)
  const [color, setColor] = useState(category?.color ?? effectiveParent?.color ?? 'cerulean')
  const [animationKey, setAnimationKey] = useState<string | null>(category?.animationKey ?? null)
  const [special, setSpecial] = useState<CategorySpecial | null>(() => {
    const own = category ? ownSpecial(category) : null
    return own ?? (isMain ? 'none' : null)
  })
  const [outOfTotals, setOutOfTotals] = useState(category?.outOfTotals ?? false)
  // null = not chosen here: the name says it, or (subcategories) the main category.
  const [carChoice, setCarChoice] = useState<CarRelation | null>(category?.car ?? null)
  const carByName = ownCarRelation({ name, car: null })
  const carShown = carChoice ?? carByName ?? (isMain ? 'none' : null)
  // A subcategory of a main category out of totals is out too.
  const parentOut = !isMain && effectiveParent?.outOfTotals === true
  const [budgetText, setBudgetText] = useState(
    category?.budgetMonthlyCents ? centsToInput(category.budgetMonthlyCents) : '',
  )
  const [thresholds, setThresholds] = useState<number[]>(category?.alertThresholds ?? [80, 100])
  const [thresholdText, setThresholdText] = useState('')
  const [deletion, setDeletion] = useState<{ state: 'counting' } | { state: 'ready'; plan: DeletionPlan } | null>(
    null,
  )
  const [deleting, setDeleting] = useState(false)
  // "Unisci a…" / "Sposta sotto…": choose the target, count, confirm.
  const [reorg, setReorg] = useState<
    | { kind: 'merge' | 'move'; step: 'pick' }
    | { kind: 'merge' | 'move'; step: 'counting'; target: Category }
    | { kind: 'merge' | 'move'; step: 'ready'; target: Category; plan: DeletionPlan }
    | null
  >(null)
  const [reorganizing, setReorganizing] = useState(false)

  const budgetCents = budgetText.trim() ? parseAmountToCents(budgetText) : null
  const budgetInvalid = budgetText.trim() !== '' && budgetCents === null
  const canSave = name.trim().length > 0 && name.trim().length <= 40 && !budgetInvalid

  function addThreshold() {
    const value = Number(thresholdText.replace('%', '').trim())
    if (!Number.isInteger(value) || value <= 0 || value > 300) return
    setThresholds((current) => [...new Set([...current, value])].sort((a, b) => a - b).slice(0, 10))
    setThresholdText('')
  }

  function save() {
    if (!canSave) return
    const input = {
      name,
      icon,
      color,
      animationKey,
      special,
      outOfTotals,
      car: carChoice,
      budgetMonthlyCents: isMain ? budgetCents : null,
      alertThresholds: thresholds,
    }
    const fail = (error: unknown) => {
      console.warn('Category write rejected', error)
      showToast(copy.expense.rejected, 'error')
    }
    if (category) {
      updateCategory(category, input, subcategoriesOf(category.id), user.uid).catch(fail)
      showToast(copy.categories.saved, 'success')
    } else {
      const siblings = effectiveParent ? subcategoriesOf(effectiveParent.id) : mainCategories
      createCategory(input, effectiveParent, siblings, user.uid).write.catch(fail)
      showToast(copy.categories.created, 'success')
    }
    onClose()
  }

  async function askDelete() {
    if (!category) return
    if (!navigator.onLine) {
      showToast(copy.categories.deleteOffline, 'error')
      return
    }
    setDeletion({ state: 'counting' })
    try {
      const plan = await planCategoryDeletion(category, subcategoriesOf(category.id))
      setDeletion({ state: 'ready', plan })
    } catch (error) {
      console.warn('Deletion plan failed', error)
      setDeletion(null)
      showToast(copy.categories.deleteOffline, 'error')
    }
  }

  async function confirmDelete(plan: DeletionPlan) {
    setDeleting(true)
    try {
      await executeCategoryDeletion(plan, user.uid)
      showToast(copy.categories.deleted, 'success')
      setDeletion(null)
      onClose()
    } catch (error) {
      console.warn('Deletion failed', error)
      showToast(copy.categories.deleteFailed, 'error')
      setDeleting(false)
    }
  }

  function pathOf(c: Category): string {
    const parentName = c.parentId ? categoryById.get(c.parentId)?.name : undefined
    return parentName ? `${parentName} › ${c.name}` : c.name
  }

  async function chooseTarget(kind: 'merge' | 'move', target: Category) {
    if (!category) return
    if (!navigator.onLine) {
      setReorg(null)
      showToast(copy.categories.changeOffline, 'error')
      return
    }
    setReorg({ kind, step: 'counting', target })
    try {
      const plan = await planCategoryMergeOrMove({ kind, source: category, target }, subcategoriesOf)
      setReorg({ kind, step: 'ready', target, plan })
    } catch (error) {
      console.warn('Merge/move plan failed', error)
      setReorg(null)
      showToast(copy.categories.changeOffline, 'error')
    }
  }

  async function confirmReorg(kind: 'merge' | 'move', target: Category, plan: DeletionPlan) {
    if (!category) return
    setReorganizing(true)
    try {
      await executeCategoryDeletion(plan, user.uid)
      const values = { nome: category.name, destinazione: pathOf(target) }
      showToast(fill(kind === 'merge' ? copy.categories.merged : copy.categories.movedUnder, values), 'success')
      setReorg(null)
      onClose()
    } catch (error) {
      console.warn('Merge/move failed', error)
      showToast(copy.categories.changeFailed, 'error')
      setReorganizing(false)
    }
  }

  let reorgMessage = ''
  if (reorg && reorg.step !== 'pick' && category) {
    const values = { nome: category.name, destinazione: pathOf(reorg.target) }
    if (reorg.step === 'counting') reorgMessage = copy.categories.deleteCounting
    else if (reorganizing) reorgMessage = copy.categories.changeRunning
    else {
      const { expenseCount, recurringCount, ruleCount } = reorg.plan
      const spese = fill(
        byCount(expenseCount, copy.categories.changeNoSpese, copy.categories.changeSpesa, copy.categories.changeSpese),
        { ...values, n: expenseCount },
      )
      const ricorrenti = fill(
        byCount(recurringCount, '', copy.categories.changeRicorrente, copy.categories.changeRicorrenti),
        { n: recurringCount },
      )
      const regole = fill(byCount(ruleCount, '', copy.categories.changeRegola, copy.categories.changeRegole), {
        n: ruleCount,
      })
      const note =
        reorg.kind === 'move'
          ? copy.categories.moveNote
          : isMain
            ? copy.categories.mergeMainNote
            : copy.categories.mergeSubNote
      reorgMessage = `${spese}${ricorrenti}${regole}${fill(note, values)}`
    }
  }

  const title = category
    ? isMain
      ? copy.categories.editTitle
      : copy.categories.editSubTitle
    : isMain
      ? copy.categories.newTitle
      : fill(copy.categories.newSubTitle, { categoria: effectiveParent?.name ?? '' })

  let deleteMessage = ''
  if (deletion?.state === 'counting') deleteMessage = copy.categories.deleteCounting
  if (deletion?.state === 'ready') {
    const { expenseCount, recurringCount } = deletion.plan
    const recurring = recurringCount
      ? fill(byCount(recurringCount, '', copy.categories.deleteRecurringOne, copy.categories.deleteRecurringMany), {
          n: recurringCount,
        })
      : ''
    const template = isMain
      ? byCount(expenseCount, copy.categories.deleteMainNone, copy.categories.deleteMainOne, copy.categories.deleteMainMany)
      : byCount(expenseCount, copy.categories.deleteSubNone, copy.categories.deleteSubOne, copy.categories.deleteSubMany)
    deleteMessage = fill(template, { n: expenseCount, categoria: effectiveParent?.name ?? '', ricorrenti: recurring })
    if (deleting) deleteMessage = copy.categories.deleting
  }

  return (
    <Sheet
      title={title}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button block onClick={save} disabled={!canSave}>
          {copy.categories.save}
        </Button>
      }
    >
      <div className={styles.form}>
        <div className={styles.preview}>
          <CategoryIcon icon={icon} color={isMain ? color : (effectiveParent?.color ?? color)} size={64} />
          <span className={styles.previewName}>{name || copy.categories.namePlaceholder}</span>
        </div>

        <label htmlFor={ids.name} className={styles.field}>
          <span className={styles.label}>{copy.categories.name}</span>
          <input
            id={ids.name}
            className={styles.input}
            value={name}
            maxLength={40}
            placeholder={copy.categories.namePlaceholder}
            onChange={(e) => {
              setName(e.target.value)
              if (!iconPicked) setIcon(suggestIcon(e.target.value) ?? FALLBACK_ICON)
            }}
          />
        </label>

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.categories.icon}</legend>
          <IconPicker
            value={icon}
            color={isMain ? color : effectiveParent?.color}
            onChange={(next) => {
              setIcon(next)
              setIconPicked(true)
            }}
          />
        </fieldset>

        {isMain ? (
          <fieldset className={styles.fieldset}>
            <legend className={styles.label}>{copy.categories.color}</legend>
            <div className={styles.colors}>
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  className={styles.swatch}
                  style={{ '--cat': categoryColor(c.key) } as CSSProperties}
                  aria-pressed={color === c.key}
                  aria-label={c.label}
                  onClick={() => setColor(c.key)}
                />
              ))}
            </div>
          </fieldset>
        ) : (
          <p className={styles.hint}>{copy.categories.colorFromParent}</p>
        )}

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.categories.special}</legend>
          <div className={styles.chips}>
            {!isMain && (
              <Chip selected={special === null} onClick={() => setSpecial(null)}>
                {copy.categories.specialInherit}
              </Chip>
            )}
            {(
              [
                ['none', copy.categories.specialNone],
                ['deductible', copy.categories.specialDeductible],
                ['warranty', copy.categories.specialWarranty],
              ] as const
            ).map(([value, label]) => (
              <Chip key={value} selected={special === value} onClick={() => setSpecial(value)}>
                {label}
              </Chip>
            ))}
          </div>
          <p className={styles.hint}>{copy.categories.specialHint[special ?? 'inherit']}
            {photosEnabled && (special === 'deductible' || special === 'warranty') && ` ${copy.categories.specialNeedsReceipt}`}</p>
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.cars.relation}</legend>
          <div className={styles.chips}>
            {!isMain && carByName === null && (
              <Chip selected={carShown === null} onClick={() => setCarChoice(null)}>
                {copy.cars.relationInherit}
              </Chip>
            )}
            {(
              [
                ['none', copy.cars.relationNone],
                ['car', copy.cars.relationCar],
                ['fuel', copy.cars.relationFuel],
              ] as const
            ).map(([value, label]) => (
              <Chip key={value} selected={carShown === value} onClick={() => setCarChoice(value)}>
                {label}
              </Chip>
            ))}
          </div>
          <p className={styles.hint}>{copy.cars.relationHint[carShown ?? 'inherit']}</p>
        </fieldset>

        {!category?.isSystem &&
          (parentOut ? (
            <p className={styles.hint}>
              {fill(copy.categories.outOfTotalsFromParent, { categoria: effectiveParent?.name ?? '' })}
            </p>
          ) : (
            <Switch
              label={copy.categories.outOfTotals}
              hint={isMain ? copy.categories.outOfTotalsHintMain : copy.categories.outOfTotalsHint}
              checked={outOfTotals}
              onChange={setOutOfTotals}
            />
          ))}

        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{copy.categories.animation}</legend>
          <div className={styles.chips}>
            <Chip selected={animationKey === null} onClick={() => setAnimationKey(null)}>
              {isMain ? copy.categories.animationDefault : copy.categories.animationInherit}
            </Chip>
            {/* For a main category "Predefinita" already means the default animation. */}
            {ANIMATIONS.filter((a) => !isMain || a.key !== DEFAULT_ANIMATION).map((a) => (
              <Chip key={a.key} selected={animationKey === a.key} onClick={() => setAnimationKey(a.key)}>
                {a.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        {isMain && (
          <>
            <label htmlFor={ids.budget} className={styles.field}>
              <span className={styles.label}>{copy.categories.budget}</span>
              <span className={styles.amountRow}>
                <input
                  id={ids.budget}
                  className={`${styles.input} amount`}
                  inputMode="decimal"
                  value={budgetText}
                  placeholder="0"
                  onChange={(e) => setBudgetText(e.target.value)}
                  aria-invalid={budgetInvalid}
                />
                <span aria-hidden="true">€</span>
              </span>
              <span className={budgetInvalid ? styles.error : styles.hint}>
                {budgetInvalid ? copy.categories.budgetInvalid : copy.categories.budgetHint}
              </span>
            </label>

            {budgetCents !== null && (
              <fieldset className={styles.fieldset}>
                <legend className={styles.label}>{copy.categories.thresholds}</legend>
                <p className={styles.hint}>{copy.categories.thresholdsHint}</p>
                <div className={styles.chips}>
                  {thresholds.map((t) => (
                    <span key={t} className={styles.threshold}>
                      {t}%
                      <button
                        type="button"
                        aria-label={fill(copy.categories.removeThreshold, { pct: t })}
                        onClick={() => setThresholds((current) => current.filter((x) => x !== t))}
                      >
                        <XIcon size={14} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className={styles.addThreshold}>
                  <input
                    id={ids.threshold}
                    className={styles.input}
                    inputMode="numeric"
                    value={thresholdText}
                    placeholder={copy.categories.thresholdPlaceholder}
                    aria-label={copy.categories.thresholds}
                    onChange={(e) => setThresholdText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addThreshold()
                      }
                    }}
                  />
                  <span aria-hidden="true">%</span>
                  <Button variant="soft" onClick={addThreshold} disabled={thresholds.length >= 10}>
                    {copy.categories.addThreshold}
                  </Button>
                </div>
              </fieldset>
            )}
          </>
        )}

        {category &&
          (category.isSystem ? (
            <p className={styles.hint}>{copy.categories.systemNote}</p>
          ) : (
            <div className={styles.reorg}>
              <Button variant="soft" onClick={() => setReorg({ kind: 'merge', step: 'pick' })}>
                <ArrowsMergeIcon size={20} aria-hidden="true" />
                {copy.categories.merge}
              </Button>
              {!isMain && (
                <Button variant="soft" onClick={() => setReorg({ kind: 'move', step: 'pick' })}>
                  <ArrowBendDownRightIcon size={20} aria-hidden="true" />
                  {copy.categories.move}
                </Button>
              )}
              <Button variant="ghost" className={styles.delete} onClick={() => void askDelete()}>
                <TrashIcon size={20} aria-hidden="true" />
                {copy.categories.delete}
              </Button>
            </div>
          ))}
      </div>

      <AnimatePresence>
        {reorg?.step === 'pick' && category && (
          <CategoryTargetSheet
            title={fill(reorg.kind === 'merge' ? copy.categories.mergeTitle : copy.categories.moveTitle, {
              nome: category.name,
            })}
            // A main category merges into a main one; a subcategory moves under a main one.
            mainOnly={isMain || reorg.kind === 'move'}
            exclude={category}
            onChoose={(target) => void chooseTarget(reorg.kind, target)}
            onClose={() => setReorg(null)}
          />
        )}
        {reorg && reorg.step !== 'pick' && category && (
          <ConfirmDialog
            title={fill(reorg.kind === 'merge' ? copy.categories.mergeConfirmTitle : copy.categories.moveConfirmTitle, {
              nome: category.name,
              destinazione: pathOf(reorg.target),
            })}
            message={reorgMessage}
            confirmLabel={reorg.kind === 'merge' ? copy.categories.mergeConfirm : copy.categories.moveConfirm}
            cancelLabel={copy.expense.cancel}
            tone="primary"
            confirmDisabled={reorg.step !== 'ready' || reorganizing}
            onConfirm={() => reorg.step === 'ready' && void confirmReorg(reorg.kind, reorg.target, reorg.plan)}
            onCancel={() => !reorganizing && setReorg(null)}
          />
        )}
        {deletion && category && (
          <ConfirmDialog
            title={fill(copy.categories.deleteTitle, { nome: category.name })}
            message={deleteMessage}
            confirmLabel={copy.categories.delete}
            cancelLabel={copy.expense.cancel}
            confirmDisabled={deletion.state !== 'ready' || deleting}
            onConfirm={() => deletion.state === 'ready' && void confirmDelete(deletion.plan)}
            onCancel={() => !deleting && setDeletion(null)}
          />
        )}
      </AnimatePresence>
    </Sheet>
  )
}
