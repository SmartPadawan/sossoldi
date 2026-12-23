import { describe, expect, it } from 'vitest'
import {
  addDaysYmd,
  formatDayHeading,
  formatDayMonth,
  formatShortDate,
  isYmd,
  liveWindowStart,
  nextMonthStart,
  romeYmd,
  sameDayPreviousMonth,
} from './dates'

describe('romeYmd', () => {
  it('uses the Rome calendar day, not UTC', () => {
    // 23:30 UTC on 30 June is already 1 July in Rome (UTC+2 in summer).
    expect(romeYmd(new Date('2026-06-30T23:30:00Z'))).toBe('2026-07-01')
    // 23:30 UTC on 31 Dec is 1 Jan in Rome (UTC+1 in winter).
    expect(romeYmd(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
    expect(romeYmd(new Date('2026-12-31T22:30:00Z'))).toBe('2026-12-31')
  })
})

describe('calendar math', () => {
  it('adds days across months and years', () => {
    expect(addDaysYmd('2026-02-28', 1)).toBe('2026-03-01')
    expect(addDaysYmd('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDaysYmd('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('clamps the same day of the previous month', () => {
    expect(sameDayPreviousMonth('2026-03-31')).toBe('2026-02-28')
    expect(sameDayPreviousMonth('2028-03-31')).toBe('2028-02-29')
    expect(sameDayPreviousMonth('2026-09-15')).toBe('2026-08-15')
    expect(sameDayPreviousMonth('2026-01-10')).toBe('2025-12-10')
  })

  it('computes the next month start', () => {
    expect(nextMonthStart('2026-12-15')).toBe('2027-01-01')
  })

  it('covers the previous month and at least 60 days', () => {
    expect(liveWindowStart('2026-09-26')).toBe('2026-07-28')
    expect(liveWindowStart('2026-03-31')).toBe('2026-01-30')
    expect(liveWindowStart('2026-09-02')).toBe('2026-07-04')
  })

  it('validates dates', () => {
    expect(isYmd('2026-02-29')).toBe(false)
    expect(isYmd('2028-02-29')).toBe(true)
    expect(isYmd('2026-9-1')).toBe(false)
  })
})

describe('formatting', () => {
  it('formats in Italian', () => {
    expect(formatDayHeading('2026-09-12', '2026-09-26')).toBe('sabato 12 settembre')
    expect(formatDayHeading('2025-09-12', '2026-09-26')).toBe('venerdì 12 settembre 2025')
    expect(formatShortDate('2026-09-12')).toBe('12 set 2026')
    expect(formatDayMonth('2026-09-12', '2026-09-26')).toBe('12 set')
    expect(formatDayMonth('2027-01-05', '2026-09-26')).toBe('5 gen 2027')
  })
})
