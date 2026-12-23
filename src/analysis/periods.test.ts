import { describe, expect, it } from 'vitest'
import { analysisRange, granularityFor, previousRange, type AnalysisPeriod } from './periods'

const custom = { from: '2026-09-01', to: '2026-09-10' }
const today = '2026-09-26'

function both(period: AnalysisPeriod, now = today, c = custom) {
  const range = analysisRange(period, now, c)
  return { range, previous: previousRange(period, range) }
}

describe('analysis periods', () => {
  it('compares the month so far with the same days of last month', () => {
    expect(both('thisMonth')).toEqual({
      range: { from: '2026-09-01', to: '2026-09-26' },
      previous: { from: '2026-08-01', to: '2026-08-26' },
    })
    // 31 march → 1–28 february.
    expect(both('thisMonth', '2027-03-31').previous).toEqual({ from: '2027-02-01', to: '2027-02-28' })
  })

  it('compares last month with the whole month before', () => {
    expect(both('lastMonth', '2026-03-15')).toEqual({
      range: { from: '2026-02-01', to: '2026-02-28' },
      previous: { from: '2026-01-01', to: '2026-01-31' },
    })
  })

  it('uses windows of the same number of days for last 30 days and custom', () => {
    expect(both('last30')).toEqual({
      range: { from: '2026-08-28', to: '2026-09-26' },
      previous: { from: '2026-07-29', to: '2026-08-27' },
    })
    expect(both('custom')).toEqual({
      range: custom,
      previous: { from: '2026-08-22', to: '2026-08-31' },
    })
    // Dates picked the wrong way round are swapped.
    expect(analysisRange('custom', today, { from: '2026-09-10', to: '2026-09-01' })).toEqual(custom)
  })

  it('last 3 months and this year compare with the same stretch before', () => {
    expect(both('last3Months')).toEqual({
      range: { from: '2026-07-01', to: '2026-09-26' },
      previous: { from: '2026-04-01', to: '2026-06-26' },
    })
    expect(both('thisYear', '2028-02-29')).toEqual({
      range: { from: '2028-01-01', to: '2028-02-29' },
      previous: { from: '2027-01-01', to: '2027-02-28' },
    })
  })

  it('picks days, weeks or months for the time axis', () => {
    expect(granularityFor({ from: '2026-09-01', to: '2026-09-30' })).toBe('day')
    expect(granularityFor({ from: '2026-08-01', to: '2026-09-30' })).toBe('week')
    expect(granularityFor({ from: '2026-01-01', to: '2026-09-26' })).toBe('month')
  })
})
