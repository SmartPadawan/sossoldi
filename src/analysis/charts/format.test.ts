import { describe, expect, it } from 'vitest'
import { formatShare, formatTick } from './format'

describe('chart formats', () => {
  it('formats shares and ticks in Italian', () => {
    expect(formatShare(0.4567)).toBe('46')
    expect(formatShare(0.034)).toBe('3,4')
    expect(formatShare(0.0004)).toBe('<0,1')
    expect(formatShare(1)).toBe('100')
    expect(formatTick(150000).replace(/\s/g, ' ')).toBe('1.500 €')
  })
})
