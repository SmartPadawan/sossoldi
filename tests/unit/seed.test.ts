import { describe, expect, it } from 'vitest'
import { CATEGORY_ICONS } from '../../src/categories/iconCatalog.ts'
import { CATEGORY_COLORS } from '../../src/categories/palette.ts'
import { buildSeedDocs, GENERALI_ID, SEED_CATEGORIES } from '../../src/data/seed.ts'
import { categoryDocSchema } from '../../src/data/types.ts'

describe('seed categories', () => {
  const docs = buildSeedDocs('uid', 'now')

  it('creates the 10 main categories with their subcategories', () => {
    expect(SEED_CATEGORIES).toHaveLength(10)
    expect(docs.filter((d) => d.data.parentId === null)).toHaveLength(10)
    expect(docs).toHaveLength(10 + 32)
  })

  it('uses unique ids, known icons and colors, valid documents', () => {
    expect(new Set(docs.map((d) => d.id)).size).toBe(docs.length)
    const colors = new Set<string>(CATEGORY_COLORS.map((c) => c.key))
    for (const { data } of docs) {
      expect(CATEGORY_ICONS[data.icon as string], data.icon as string).toBeDefined()
      expect(colors.has(data.color as string)).toBe(true)
      expect(categoryDocSchema.safeParse(data).success).toBe(true)
    }
  })

  it('gives different colors to the main categories', () => {
    const mains = docs.filter((d) => d.data.parentId === null)
    expect(new Set(mains.map((d) => d.data.color)).size).toBe(mains.length)
  })

  it('keeps "Generali" as the only system category, last and without subcategories', () => {
    const generali = docs.find((d) => d.id === GENERALI_ID)!
    expect(generali.data.isSystem).toBe(true)
    expect(docs.filter((d) => d.data.isSystem)).toHaveLength(1)
    expect(docs.filter((d) => d.data.parentId === GENERALI_ID)).toHaveLength(0)
    const orders = docs.filter((d) => d.data.parentId === null).map((d) => d.data.order as number)
    expect(Math.max(...orders)).toBe(generali.data.order)
  })
})
