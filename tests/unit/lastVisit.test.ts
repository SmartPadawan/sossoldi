import { describe, expect, it } from 'vitest'
import type { Expense } from '../../src/data/types.ts'
import { isNewForMe } from '../../src/insights/lastVisit.ts'

const expense = (createdBy: string, createdAt: Date | null, pendingSync = false) =>
  ({ id: 'e', createdBy, createdAt, pendingSync }) as Expense

describe('isNewForMe', () => {
  const lastVisit = new Date('2026-09-28T08:00:00Z').getTime()
  const after = new Date('2026-09-28T09:00:00Z')
  const before = new Date('2026-09-28T07:00:00Z')

  it('marks what the other person added after my last visit', () => {
    expect(isNewForMe(expense('anna', after), 'marta', lastVisit)).toBe(true)
    expect(isNewForMe(expense('anna', before), 'marta', lastVisit)).toBe(false)
  })

  it('never marks my own expenses, unsynced ones or anything on the first run', () => {
    expect(isNewForMe(expense('marta', after), 'marta', lastVisit)).toBe(false)
    expect(isNewForMe(expense('anna', after, true), 'marta', lastVisit)).toBe(false)
    expect(isNewForMe(expense('anna', null), 'marta', lastVisit)).toBe(false)
    expect(isNewForMe(expense('anna', after), 'marta', null)).toBe(false)
  })
})
