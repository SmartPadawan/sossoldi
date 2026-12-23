import { GENERALI_ORDER } from './seed'
import type { Category } from './types'

/** Valid, unique, sorted alert thresholds (percent), at most 10. */
export function cleanThresholds(values: number[]): number[] {
  return [...new Set(values.filter((v) => Number.isInteger(v) && v > 0 && v <= 300))].sort((a, b) => a - b).slice(0, 10)
}

/** Next `order` among siblings ("Generali" always stays last). */
export function nextOrder(siblings: Category[]): number {
  const orders = siblings.filter((c) => !c.isSystem).map((c) => c.order)
  return orders.length ? Math.min(Math.max(...orders) + 1, GENERALI_ORDER - 1) : 0
}

const BATCH_LIMIT = 500

/** Chunks of at most 500 operations (Firestore batch limit), order kept. */
export function chunkOperations<T>(operations: T[], size = BATCH_LIMIT): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < operations.length; i += size) chunks.push(operations.slice(i, i + size))
  return chunks
}

// ---- merge and move (Altro › Categorie) ---------------------------------------

/**
 * - merge: `source` disappears into `target`. A main category merges into
 *   another main one (its subcategories go along; one with the same name as
 *   a target's subcategory joins it). A subcategory merges into any
 *   category or subcategory.
 * - move: a subcategory goes under another main category, with its expenses.
 */
export type CategoryChange =
  | { kind: 'merge'; source: Category; target: Category }
  | { kind: 'move'; source: Category; target: Category }

type Link = { categoryId: string; subcategoryId: string | null }

export interface ChangePlan {
  /** Expenses and recurring expenses to read: those where this field is this id. */
  affected: { field: 'categoryId' | 'subcategoryId'; id: string }
  /** Where one of them goes. */
  relink: (current: Link) => Link
  categoryUpdates: { id: string; fields: Record<string, unknown> }[]
  /** Deleted after every move, subcategories before their main category. */
  deletes: string[]
}

function sameName(a: string, b: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()
  return norm(a) === norm(b)
}

/** What `change` means for expenses and categories (pure: the writer queries and applies it). */
export function planCategoryChange(change: CategoryChange, subcategoriesOf: (id: string) => Category[]): ChangePlan {
  const { source, target } = change
  if (source.isSystem) throw new Error('Generali cannot be merged or moved')
  if (source.id === target.id) throw new Error('Same category')

  if (change.kind === 'move') {
    if (source.parentId === null || target.parentId !== null)
      throw new Error('Only subcategories move, under a main category')
    return {
      affected: { field: 'subcategoryId', id: source.id },
      relink: (current) => ({ categoryId: target.id, subcategoryId: current.subcategoryId }),
      categoryUpdates: [
        {
          id: source.id,
          fields: { parentId: target.id, color: target.color, order: nextOrder(subcategoriesOf(target.id)) },
        },
      ],
      deletes: [],
    }
  }

  // A subcategory into a main category (without subcategory) or into another subcategory.
  if (source.parentId !== null) {
    const to: Link =
      target.parentId === null
        ? { categoryId: target.id, subcategoryId: null }
        : { categoryId: target.parentId, subcategoryId: target.id }
    return {
      affected: { field: 'subcategoryId', id: source.id },
      relink: () => to,
      categoryUpdates: [],
      deletes: [source.id],
    }
  }

  // A main category into another main category.
  if (target.parentId !== null) throw new Error('A main category merges into a main category')
  const targetSubs = subcategoriesOf(target.id)
  const joined = new Map<string, string>()
  const categoryUpdates: ChangePlan['categoryUpdates'] = []
  const deletes: string[] = []
  let order = nextOrder(targetSubs)
  for (const sub of subcategoriesOf(source.id)) {
    const twin = targetSubs.find((t) => sameName(t.name, sub.name))
    if (twin) {
      joined.set(sub.id, twin.id)
      deletes.push(sub.id)
    } else {
      categoryUpdates.push({ id: sub.id, fields: { parentId: target.id, color: target.color, order } })
      order += 1
    }
  }
  deletes.push(source.id)
  return {
    affected: { field: 'categoryId', id: source.id },
    relink: (current) => ({
      categoryId: target.id,
      subcategoryId: current.subcategoryId ? (joined.get(current.subcategoryId) ?? current.subcategoryId) : null,
    }),
    categoryUpdates,
    deletes,
  }
}
