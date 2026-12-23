import { describe, expect, it } from 'vitest'
import { centsToInput, formatCents, parseAmountToCents, parseBalanceToCents } from './money'

describe('parseAmountToCents', () => {
  it.each([
    ['12', 1200],
    ['12,5', 1250],
    ['12,50', 1250],
    ['12.5', 1250],
    ['0,99', 99],
    [',5', 50],
    ['1.234,56', 123456],
    ['1,234.56', 123456],
    ['1 234,56', 123456],
    ['1.234', 123400],
    ['1.000.000', 100000000],
    ['€ 42', 4200],
    ['1000', 100000],
  ])('%s → %i', (input, cents) => {
    expect(parseAmountToCents(input)).toBe(cents)
  })

  it.each(['', '0', '0,00', 'abc', '12,345', '1,2,3', '-5', '12€50', '1.000.000,01'])(
    'rejects %s',
    (input) => {
      expect(parseAmountToCents(input)).toBeNull()
    },
  )
})

describe('formatCents', () => {
  it('uses Italian formatting with grouping', () => {
    expect(formatCents(123456).replace(/ /g, ' ')).toBe('1.234,56 €')
    expect(formatCents(5).replace(/ /g, ' ')).toBe('0,05 €')
  })
})

describe('centsToInput', () => {
  it('round-trips with the parser', () => {
    for (const cents of [1, 99, 100, 1250, 123456, 100000]) {
      expect(parseAmountToCents(centsToInput(cents))).toBe(cents)
    }
  })
})

describe('parseBalanceToCents', () => {
  const MAX = 10_000_000_000
  it.each([
    ['0', 0],
    ['-0', 0],
    ['18.000', 1800000],
    ['2.500.000,50', 250000050],
    ['-350,50', -35050],
    ['−12', -1200],
    ['€ -40', -4000],
  ])('%s → %i', (input, cents) => {
    expect(parseBalanceToCents(input, MAX)).toBe(cents)
  })

  it.each(['', '-', 'abc', '--5', '12,345', '200.000.000'])('rejects %s', (input) => {
    expect(parseBalanceToCents(input, MAX)).toBeNull()
  })

  it('round-trips with centsToInput and a sign', () => {
    for (const cents of [0, 5, -5, 123456, -35050, 1800000]) {
      const text = `${cents < 0 ? '-' : ''}${centsToInput(Math.abs(cents))}`
      expect(parseBalanceToCents(text, MAX)).toBe(cents)
    }
  })
})
