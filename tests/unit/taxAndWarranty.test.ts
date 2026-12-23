import { describe, expect, it } from 'vitest'
import type { Category, Expense } from '../../src/data/types'
import { checkSave, defaultWarrantyUntil, specialOf } from '../../src/expenses/taxAndWarranty'
import { groupWarranties, isExpiringSoon } from '../../src/expenses/warranties'

const cat = (id: string, special: Category['special'] = null, parentId: string | null = null) =>
  ({ id, special, parentId }) as Category

describe('what a category allows', () => {
  it('uses the category choice, the subcategory can override it', () => {
    expect(specialOf(cat('bonus-mobili', 'deductible'), undefined)).toBe('deductible')
    expect(specialOf(cat('casa', 'none'), cat('elettrodomestici', 'warranty', 'casa'))).toBe('warranty')
    expect(specialOf(cat('lavori', 'deductible'), cat('giardino', 'none', 'lavori'))).toBe('none')
    expect(specialOf(cat('lavori', 'deductible'), cat('bagno', null, 'lavori'))).toBe('deductible')
    expect(specialOf(cat('svago'), undefined)).toBe('none')
  })

  it('keeps the old behaviour for seeded categories nobody configured', () => {
    expect(specialOf(cat('salute'), cat('salute-farmacia', null, 'salute'))).toBe('deductible')
    expect(specialOf(cat('casa'), cat('casa-tecnologia', null, 'casa'))).toBe('warranty')
    expect(specialOf(cat('casa'), cat('casa-bollette', null, 'casa'))).toBe('none')
    expect(specialOf(cat('salute', 'none'), undefined)).toBe('none')
  })
})

describe('saving a deductible or warranty expense', () => {
  const base = { special: 'deductible' as const, deductible: null, warrantyUntil: null, hasReceipt: false }

  it('asks when an expense of a deductible category was never marked', () => {
    expect(checkSave(base)).toBe('askDeductible')
    expect(checkSave({ ...base, deductible: false })).toBe('ok')
    expect(checkSave({ ...base, special: 'none' })).toBe('ok')
  })

  it('needs the receipt for the 730 and for the warranty', () => {
    expect(checkSave({ ...base, deductible: true })).toBe('deductibleNeedsReceipt')
    expect(checkSave({ ...base, deductible: true, hasReceipt: true })).toBe('ok')
    expect(checkSave({ ...base, special: 'warranty', warrantyUntil: '2028-01-01' })).toBe('warrantyNeedsReceipt')
    expect(checkSave({ ...base, special: 'warranty', warrantyUntil: '2028-01-01', hasReceipt: true })).toBe('ok')
  })

  it('suggests two years of warranty', () => {
    expect(defaultWarrantyUntil('2026-02-28')).toBe('2028-02-28')
  })
})

describe('warranties list', () => {
  const e = (id: string, warrantyUntil: string | null, status: Expense['status'] = 'confirmed') =>
    ({ id, warrantyUntil, status }) as Expense

  it('splits active and expired, next to expire first', () => {
    const { active, expired } = groupWarranties(
      [e('a', '2027-01-01'), e('b', '2026-10-10'), e('c', '2025-01-01'), e('d', null), e('s', '2027-01-01', 'skipped')],
      '2026-09-29',
    )
    expect(active.map((x) => x.id)).toEqual(['b', 'a'])
    expect(expired.map((x) => x.id)).toEqual(['c'])
    expect(isExpiringSoon(e('b', '2026-10-10'), '2026-09-29')).toBe(true)
    expect(isExpiringSoon(e('a', '2027-01-01'), '2026-09-29')).toBe(false)
  })
})
