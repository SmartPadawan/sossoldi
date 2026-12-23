import { describe, expect, it } from 'vitest'
import { nextOccurrence, occurrenceId, occurrencesBetween, shiftDay, type Schedule } from './schedule'

function schedule(overrides: Partial<Schedule> & Pick<Schedule, 'frequency'>): Schedule {
  return { startDate: '2026-01-01', endDate: null, ...overrides }
}

describe('shiftDay', () => {
  it('crosses months, years and leap days', () => {
    expect(shiftDay('2026-01-31', 1)).toBe('2026-02-01')
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29')
    expect(shiftDay('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('occurrencesBetween', () => {
  it('monthly on the 31st uses the last day of shorter months', () => {
    const s = schedule({ frequency: { type: 'monthly', dayOfMonth: 31 } })
    expect(occurrencesBetween(s, '2025-12-31', '2026-06-30')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
      '2026-06-30',
    ])
  })

  it('knows leap years', () => {
    const s = schedule({ frequency: { type: 'monthly', dayOfMonth: 30 }, startDate: '2028-01-01' })
    expect(occurrencesBetween(s, '2028-01-31', '2028-03-31')).toEqual(['2028-02-29', '2028-03-30'])
    const yearly = schedule({ frequency: { type: 'yearly', dayOfMonth: 29 }, startDate: '2027-02-01' })
    expect(occurrencesBetween(yearly, '2027-01-01', '2029-12-31')).toEqual([
      '2027-02-28',
      '2028-02-29',
      '2029-02-28',
    ])
  })

  it('specific months, every year', () => {
    const s = schedule({ frequency: { type: 'specificMonths', dayOfMonth: 15, months: [11, 1, 3] } })
    expect(occurrencesBetween(s, '2025-12-31', '2027-02-01')).toEqual([
      '2026-01-15',
      '2026-03-15',
      '2026-11-15',
      '2027-01-15',
    ])
  })

  it('bimonthly counts from the start month', () => {
    const s = schedule({ frequency: { type: 'bimonthly', dayOfMonth: 5 }, startDate: '2026-03-01' })
    expect(occurrencesBetween(s, '2026-01-01', '2026-12-31')).toEqual([
      '2026-03-05',
      '2026-05-05',
      '2026-07-05',
      '2026-09-05',
      '2026-11-05',
    ])
    // Same rhythm when resuming from the middle of the year.
    expect(occurrencesBetween(s, '2026-08-01', '2027-03-31')).toEqual(['2026-09-05', '2026-11-05', '2027-01-05', '2027-03-05'])
  })

  it('quarterly, semiannual and yearly', () => {
    const start = '2026-02-10'
    const q = schedule({ frequency: { type: 'quarterly', dayOfMonth: 10 }, startDate: start })
    expect(occurrencesBetween(q, '2026-01-01', '2027-02-10')).toEqual([
      '2026-02-10',
      '2026-05-10',
      '2026-08-10',
      '2026-11-10',
      '2027-02-10',
    ])
    const h = schedule({ frequency: { type: 'semiannual', dayOfMonth: 10 }, startDate: start })
    expect(occurrencesBetween(h, '2026-01-01', '2027-12-31')).toEqual(['2026-02-10', '2026-08-10', '2027-02-10', '2027-08-10'])
    const y = schedule({ frequency: { type: 'yearly', dayOfMonth: 10 }, startDate: start })
    expect(occurrencesBetween(y, '2026-01-01', '2028-12-31')).toEqual(['2026-02-10', '2027-02-10', '2028-02-10'])
  })

  it('stops at the end date (included)', () => {
    const s = schedule({ frequency: { type: 'monthly', dayOfMonth: 10 }, endDate: '2026-04-10' })
    expect(occurrencesBetween(s, '2025-12-31', '2026-12-31')).toEqual([
      '2026-01-10',
      '2026-02-10',
      '2026-03-10',
      '2026-04-10',
    ])
    const early = { ...s, endDate: '2026-04-09' }
    expect(occurrencesBetween(early, '2026-02-10', '2026-12-31')).toEqual(['2026-03-10'])
  })

  it('a start in the middle of the month skips a day already passed', () => {
    const s = schedule({ frequency: { type: 'monthly', dayOfMonth: 5 }, startDate: '2026-03-20' })
    expect(occurrencesBetween(s, '2026-03-19', '2026-06-01')).toEqual(['2026-04-05', '2026-05-05'])
    const sameDay = schedule({ frequency: { type: 'monthly', dayOfMonth: 20 }, startDate: '2026-03-20' })
    expect(occurrencesBetween(sameDay, '2026-03-19', '2026-04-19')).toEqual(['2026-03-20'])
  })

  it('never returns dates up to afterExclusive (already generated)', () => {
    const s = schedule({ frequency: { type: 'monthly', dayOfMonth: 1 } })
    expect(occurrencesBetween(s, '2026-05-01', '2026-05-31')).toEqual([])
    expect(occurrencesBetween(s, '2026-04-30', '2026-05-01')).toEqual(['2026-05-01'])
    expect(occurrencesBetween(s, '2026-06-01', '2026-05-01')).toEqual([])
  })

  it('handles a specificMonths list with nothing ticked', () => {
    const s = schedule({ frequency: { type: 'specificMonths', dayOfMonth: 1, months: [] } })
    expect(occurrencesBetween(s, '2025-12-31', '2026-12-31')).toEqual([])
    expect(nextOccurrence(s, '2026-01-01')).toBeNull()
  })
})

describe('nextOccurrence', () => {
  it('finds the next due date, today included', () => {
    const s = schedule({ frequency: { type: 'monthly', dayOfMonth: 31 } })
    expect(nextOccurrence(s, '2026-02-01')).toBe('2026-02-28')
    expect(nextOccurrence(s, '2026-02-28')).toBe('2026-02-28')
    expect(nextOccurrence(s, '2026-03-01')).toBe('2026-03-31')
  })

  it('waits for the start date and respects the rhythm', () => {
    const s = schedule({ frequency: { type: 'yearly', dayOfMonth: 15 }, startDate: '2026-03-20' })
    expect(nextOccurrence(s, '2026-01-01')).toBe('2027-03-15')
    const b = schedule({ frequency: { type: 'bimonthly', dayOfMonth: 5 }, startDate: '2026-03-01' })
    expect(nextOccurrence(b, '2026-04-01')).toBe('2026-05-05')
    const m = schedule({ frequency: { type: 'specificMonths', dayOfMonth: 20, months: [12] } })
    expect(nextOccurrence(m, '2026-12-21')).toBe('2027-12-20')
  })

  it('returns null after the end date', () => {
    const s = schedule({ frequency: { type: 'monthly', dayOfMonth: 10 }, endDate: '2026-05-01' })
    expect(nextOccurrence(s, '2026-04-11')).toBeNull()
    expect(nextOccurrence(s, '2026-04-10')).toBe('2026-04-10')
  })
})

describe('occurrenceId', () => {
  it('is deterministic', () => {
    expect(occurrenceId('abc', '2026-09-05')).toBe('rec_abc_20260905')
  })
})
