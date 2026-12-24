import {
  doc,
  getDocsFromServer,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type QueryDocumentSnapshot,
} from 'firebase/firestore'
import { db } from '../firebase/app'
import { historyIsStale } from '../history/store'
import { track } from '../outbox/track'
import { categoriesCol, categoryRef, expensesCol, importRulesCol, recurringCol, shortcutsCol } from './refs'
import { chunkOperations, cleanThresholds, nextOrder, planCategoryChange, type CategoryChange } from './categoryHelpers'
import { GENERALI_ID } from './seed'
import type { CarRelation, Category, CategorySpecial } from './types'

/** Animation for a category; null = inherit (main category, then default). */
export function setCategoryAnimation(id: string, animationKey: string | null, uid: string): Promise<void> {
  const write = updateDoc(categoryRef(id), { animationKey, updatedBy: uid, updatedAt: serverTimestamp() })
  return track({ kind: 'category', action: 'update', id, fields: { animationKey } }, write)
}

export interface CategoryInput {
  name: string
  icon: string
  color: string
  animationKey: string | null
  /** null (subcategories only) = like the main category. */
  special: CategorySpecial | null
  outOfTotals: boolean
  /** null = decided by the name, or by the main category. */
  car: CarRelation | null
  /** Main categories only. */
  budgetMonthlyCents: number | null
  alertThresholds: number[]
}

export function createCategory(input: CategoryInput, parent: Category | null, siblings: Category[], uid: string) {
  const ref = doc(categoriesCol())
  const stamps = { createdAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: uid }
  const base = {
    name: input.name.trim(),
    parentId: parent?.id ?? null,
    icon: input.icon,
    // Subcategories share the color of their main category.
    color: parent?.color ?? input.color,
    order: nextOrder(siblings),
    isSystem: false,
    animationKey: input.animationKey,
    special: parent ? input.special : (input.special ?? 'none'),
    outOfTotals: input.outOfTotals,
    car: input.car,
  }
  const data = parent
    ? { ...base, ...stamps }
    : {
        ...base,
        budgetMonthlyCents: input.budgetMonthlyCents,
        alertThresholds: cleanThresholds(input.alertThresholds),
        ...stamps,
      }
  const batch = writeBatch(db)
  batch.set(ref, data)
  return { id: ref.id, write: track({ kind: 'category', action: 'create', id: ref.id, name: base.name }, batch.commit()) }
}

export function updateCategory(category: Category, input: CategoryInput, subcategories: Category[], uid: string) {
  const stamps = { updatedBy: uid, updatedAt: serverTimestamp() }
  const batch = writeBatch(db)
  const special = category.parentId === null ? (input.special ?? 'none') : input.special
  const plain = {
    name: input.name.trim(),
    icon: input.icon,
    animationKey: input.animationKey,
    special,
    outOfTotals: input.outOfTotals,
    car: input.car,
  }
  const common = { ...plain, ...stamps }
  const mainOnly = {
    color: input.color,
    budgetMonthlyCents: input.budgetMonthlyCents,
    alertThresholds: cleanThresholds(input.alertThresholds),
  }
  if (category.parentId === null) {
    batch.update(categoryRef(category.id), { ...common, ...mainOnly })
    // Keep subcategories on the main category's color.
    if (input.color !== category.color) {
      for (const sub of subcategories) batch.update(categoryRef(sub.id), { color: input.color, ...stamps })
    }
  } else {
    batch.update(categoryRef(category.id), common)
  }
  const fields = category.parentId === null ? { ...plain, ...mainOnly } : plain
  return track({ kind: 'category', action: 'update', id: category.id, name: plain.name, fields }, batch.commit())
}

/** "Suggerisci icone": new icons for several categories at once. */
export function setCategoryIcons(changes: { id: string; icon: string }[], uid: string): Promise<void> {
  const commits = chunkOperations(changes).map((chunk) => {
    const batch = writeBatch(db)
    for (const { id, icon } of chunk) batch.update(categoryRef(id), { icon, updatedBy: uid, updatedAt: serverTimestamp() })
    return track({ kind: 'category', action: 'update', id: chunk[0].id, fields: { icon: chunk[0].icon } }, batch.commit())
  })
  return Promise.all(commits).then(() => undefined)
}

/** Saves a new order for siblings (only the ones that moved). */
export function reorderCategories(ordered: Category[], uid: string): Promise<void> | null {
  const batch = writeBatch(db)
  let moved: { id: string; order: number } | null = null
  ordered.forEach((category, index) => {
    if (category.isSystem || category.order === index) return
    batch.update(categoryRef(category.id), { order: index, updatedBy: uid, updatedAt: serverTimestamp() })
    moved ??= { id: category.id, order: index }
  })
  // A cast: assigned inside the callback, where TypeScript doesn't look.
  const first = moved as { id: string; order: number } | null
  return first && track({ kind: 'category', action: 'order', id: first.id, fields: { order: first.order } }, batch.commit())
}

// ---- deletion (section 5.3 of the specs) ------------------------------------

export interface DeletionPlan {
  /** Expenses, recurring expenses, shortcuts and import rules to update, with the fields to set. */
  moves: { ref: DocumentReference; fields: Record<string, unknown> }[]
  /** Categories that stay but change (a subcategory moving under another main one). */
  updates: { ref: DocumentReference; fields: Record<string, unknown> }[]
  /** Categories to delete (subcategories first, then the category). */
  deletes: DocumentReference[]
  expenseCount: number
  recurringCount: number
  /** Import rules (Altro › Regole dell'import) that follow. */
  ruleCount: number
}

/**
 * Reads (from the server: the plan must be complete) what deleting a category
 * implies. Main category: its expenses and recurring expenses go to
 * "Generali" without subcategory, its subcategories are deleted.
 * Subcategory: its expenses stay in the main category without subcategory,
 * and so do the import rules pointing to it. The rules of a deleted main
 * category are left "Da rivedere" (Altro › Regole dell'import), not sent to
 * "Generali".
 */
export async function planCategoryDeletion(category: Category, subcategories: Category[]): Promise<DeletionPlan> {
  if (category.isSystem || category.id === GENERALI_ID) throw new Error('Generali cannot be deleted')
  const isMain = category.parentId === null
  const field = isMain ? 'categoryId' : 'subcategoryId'
  const [expenses, recurring, shortcuts, rules] = await Promise.all([
    getDocsFromServer(query(expensesCol(), where(field, '==', category.id))),
    getDocsFromServer(query(recurringCol(), where(field, '==', category.id))),
    // Shortcuts go along like the recurring expenses.
    getDocsFromServer(query(shortcutsCol(), where(field, '==', category.id))),
    isMain ? null : getDocsFromServer(query(importRulesCol(), where('subcategoryId', '==', category.id))),
  ])
  const fields = isMain ? { categoryId: GENERALI_ID, subcategoryId: null } : { subcategoryId: null }
  return {
    moves: [...expenses.docs, ...recurring.docs, ...shortcuts.docs, ...(rules?.docs ?? [])].map((snap) => ({
      ref: snap.ref,
      fields,
    })),
    updates: [],
    deletes: [...(isMain ? subcategories.map((s) => categoryRef(s.id)) : []), categoryRef(category.id)],
    expenseCount: expenses.size,
    recurringCount: recurring.size,
    ruleCount: rules?.size ?? 0,
  }
}

/**
 * "Unisci a…" and "Sposta sotto…" (see planCategoryChange): reads from the
 * server every expense, recurring expense, shortcut and import rule involved; they all
 * follow the same way, so the next import proposes the new category.
 */
export async function planCategoryMergeOrMove(
  change: CategoryChange,
  subcategoriesOf: (id: string) => Category[],
): Promise<DeletionPlan> {
  const plan = planCategoryChange(change, subcategoriesOf)
  const { field, id } = plan.affected
  const [expenses, recurring, shortcuts, rules] = await Promise.all([
    getDocsFromServer(query(expensesCol(), where(field, '==', id))),
    getDocsFromServer(query(recurringCol(), where(field, '==', id))),
    getDocsFromServer(query(shortcutsCol(), where(field, '==', id))),
    getDocsFromServer(query(importRulesCol(), where(field, '==', id))),
  ])
  const move = (snap: QueryDocumentSnapshot) => {
    const data = snap.data()
    const current = { categoryId: String(data.categoryId), subcategoryId: (data.subcategoryId as string | null) ?? null }
    return { ref: snap.ref, fields: plan.relink(current) }
  }
  return {
    moves: [...expenses.docs, ...recurring.docs, ...shortcuts.docs, ...rules.docs].map(move),
    updates: plan.categoryUpdates.map((u) => ({ ref: categoryRef(u.id), fields: u.fields })),
    deletes: plan.deletes.map(categoryRef),
    expenseCount: expenses.size,
    recurringCount: recurring.size,
    ruleCount: rules.size,
  }
}

/**
 * Runs the plan: first every move (so no expense is ever left pointing to a
 * deleted category), then the category changes and the deletions, in
 * batches of 500 writes.
 */
export async function executeCategoryDeletion(plan: DeletionPlan, uid: string): Promise<void> {
  type Op = { kind: 'update'; ref: DocumentReference; fields: Record<string, unknown> } | { kind: 'delete'; ref: DocumentReference }
  const operations: Op[] = [
    ...plan.moves.map((m) => ({ kind: 'update' as const, ...m })),
    ...plan.updates.map((u) => ({ kind: 'update' as const, ...u })),
    ...plan.deletes.map((ref) => ({ kind: 'delete' as const, ref })),
  ]
  for (const chunk of chunkOperations(operations)) {
    const batch = writeBatch(db)
    for (const op of chunk) {
      if (op.kind === 'update') batch.update(op.ref, { ...op.fields, updatedBy: uid, updatedAt: serverTimestamp() })
      else batch.delete(op.ref)
    }
    await batch.commit()
  }
  historyIsStale()
}
