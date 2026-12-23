import { describe, expect, it } from 'vitest'
import { fill } from '../../src/copy/it'
import { matchesSearch, parseSearch, searchSuggestions } from '../../src/data/search'
import { formatCents } from '../../src/lib/money'

const e = (title: string, amountCents: number, note = '') => ({ title, amountCents, note })

describe('movements search', () => {
  it('finds words in title and note, ignoring accents and case', () => {
    const q = parseSearch('caffe BAR')
    expect(matchesSearch(e('Caffè', 120, 'al bar'), q)).toBe(true)
    expect(matchesSearch(e('Caffè', 120), q)).toBe(false)
  })

  it('reads a bare number as the exact amount, or as text', () => {
    const q = parseSearch('12,50')
    expect(matchesSearch(e('Pizza', 1250), q)).toBe(true)
    expect(matchesSearch(e('Pizza', 1200), q)).toBe(false)
    expect(matchesSearch(e('Scontrino 12,50', 999), q)).toBe(true)
    expect(matchesSearch(e('Pizza', 1250), parseSearch('12.5€'))).toBe(true)
  })

  it('understands more than, less than and ranges, also with spaces', () => {
    expect(matchesSearch(e('Tv', 45000), parseSearch('> 100'))).toBe(true)
    expect(matchesSearch(e('Caffè', 10000), parseSearch('>100'))).toBe(false)
    expect(matchesSearch(e('Caffè', 120), parseSearch('<10 €'))).toBe(true)
    expect(matchesSearch(e('Spesa', 5000), parseSearch('20 - 50'))).toBe(true)
    expect(matchesSearch(e('Spesa', 5001), parseSearch('50-20'))).toBe(false)
  })

  it('combines words and amounts', () => {
    const q = parseSearch('pizza >20')
    expect(matchesSearch(e('Pizza', 2500), q)).toBe(true)
    expect(matchesSearch(e('Pizza', 1500), q)).toBe(false)
    expect(matchesSearch(e('Sushi', 2500), q)).toBe(false)
  })

  it('keeps text with dashes as words', () => {
    expect(matchesSearch(e('Wi-fi casa', 2990), parseSearch('wi-fi'))).toBe(true)
  })

  it('suggests examples, then more/less/around a typed number', () => {
    const labels = { above: 'Più di {importo}', below: 'Meno di {importo}', around: 'Circa {importo}', examples: [] }
    expect(searchSuggestions('pizza', labels, formatCents, fill)).toEqual([])
    const s = searchSuggestions('50', labels, formatCents, fill)
    expect(s.map((x) => x.value)).toEqual(['>50', '<50', '45-55'])
    expect(s[0].label).toBe(`Più di ${formatCents(5000)}`)
  })
})
