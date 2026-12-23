import { describe, expect, it } from 'vitest'
import { chunkOperations, cleanThresholds, nextOrder, planCategoryChange } from './categoryHelpers'
import type { Category } from './types'

describe('category helpers', () => {
  it('splits operations in batches of at most 500', () => {
    const ops = Array.from({ length: 1234 }, (_, i) => i)
    const chunks = chunkOperations(ops)
    expect(chunks.map((c) => c.length)).toEqual([500, 500, 234])
    expect(chunks.flat()).toEqual(ops)
    expect(chunkOperations([])).toEqual([])
  })

  it('places new categories after the others but before "Generali"', () => {
    const cats = [
      { order: 0, isSystem: false },
      { order: 7, isSystem: false },
      { order: 1000, isSystem: true },
    ] as Category[]
    expect(nextOrder(cats)).toBe(8)
    expect(nextOrder([])).toBe(0)
  })

  it('cleans alert thresholds', () => {
    expect(cleanThresholds([100, 80, 80, 0, -5, 12.5, 350, 50])).toEqual([50, 80, 100])
  })
})

describe('merging and moving categories', () => {
  const cat = (id: string, name: string, parentId: string | null = null, extra: Partial<Category> = {}) =>
    ({ id, name, parentId, color: `${id}-color`, order: 0, isSystem: false, ...extra }) as Category
  const all = [
    cat('tempo', 'Tempo libero'),
    cat('tempo-bar', 'Bar', 'tempo'),
    cat('tempo-cinema', 'Cinema', 'tempo', { order: 1 }),
    cat('uscite', 'Uscite'),
    cat('uscite-bar', 'BAR', 'uscite', { order: 4 }),
    cat('generali', 'Generali', null, { isSystem: true }),
  ]
  const byId = new Map(all.map((c) => [c.id, c]))
  const subsOf = (id: string) => all.filter((c) => c.parentId === id)
  const get = (id: string) => byId.get(id) as Category

  it('merges a main category: subcategories go along, same-name ones join', () => {
    const plan = planCategoryChange({ kind: 'merge', source: get('tempo'), target: get('uscite') }, subsOf)
    expect(plan.affected).toEqual({ field: 'categoryId', id: 'tempo' })
    expect(plan.relink({ categoryId: 'tempo', subcategoryId: 'tempo-bar' })).toEqual({
      categoryId: 'uscite',
      subcategoryId: 'uscite-bar',
    })
    expect(plan.relink({ categoryId: 'tempo', subcategoryId: 'tempo-cinema' })).toEqual({
      categoryId: 'uscite',
      subcategoryId: 'tempo-cinema',
    })
    expect(plan.relink({ categoryId: 'tempo', subcategoryId: null })).toEqual({
      categoryId: 'uscite',
      subcategoryId: null,
    })
    expect(plan.categoryUpdates).toEqual([
      { id: 'tempo-cinema', fields: { parentId: 'uscite', color: 'uscite-color', order: 5 } },
    ])
    expect(plan.deletes).toEqual(['tempo-bar', 'tempo'])
  })

  it('merges a subcategory into another one or into a main category', () => {
    const intoSub = planCategoryChange(
      { kind: 'merge', source: get('tempo-cinema'), target: get('uscite-bar') },
      subsOf,
    )
    expect(intoSub.affected).toEqual({ field: 'subcategoryId', id: 'tempo-cinema' })
    expect(intoSub.relink({ categoryId: 'tempo', subcategoryId: 'tempo-cinema' })).toEqual({
      categoryId: 'uscite',
      subcategoryId: 'uscite-bar',
    })
    expect(intoSub.deletes).toEqual(['tempo-cinema'])
    const intoMain = planCategoryChange({ kind: 'merge', source: get('tempo-cinema'), target: get('generali') }, subsOf)
    expect(intoMain.relink({ categoryId: 'tempo', subcategoryId: 'tempo-cinema' })).toEqual({
      categoryId: 'generali',
      subcategoryId: null,
    })
  })

  it('moves a subcategory under another main category, with its expenses', () => {
    const plan = planCategoryChange({ kind: 'move', source: get('tempo-cinema'), target: get('uscite') }, subsOf)
    expect(plan.relink({ categoryId: 'tempo', subcategoryId: 'tempo-cinema' })).toEqual({
      categoryId: 'uscite',
      subcategoryId: 'tempo-cinema',
    })
    expect(plan.categoryUpdates).toEqual([
      { id: 'tempo-cinema', fields: { parentId: 'uscite', color: 'uscite-color', order: 5 } },
    ])
    expect(plan.deletes).toEqual([])
  })

  it('never merges or moves "Generali"', () => {
    expect(() => planCategoryChange({ kind: 'merge', source: get('generali'), target: get('tempo') }, subsOf)).toThrow()
    expect(() =>
      planCategoryChange({ kind: 'merge', source: get('tempo'), target: get('uscite-bar') }, subsOf),
    ).toThrow()
  })
})
