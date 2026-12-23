import { describe, expect, it } from 'vitest'
import { copy, fill } from '../../src/copy/it.ts'

// Protects hand edits of src/copy/it.ts (see SETUP.md, "Modificare i testi").

function arrays(node: unknown, path: string[] = []): [string, readonly unknown[]][] {
  if (Array.isArray(node)) return [[path.join('.'), node]]
  if (node && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) => arrays(value, [...path, key]))
  }
  return []
}

describe('copy', () => {
  it('has at least one non-empty line in every list of variants', () => {
    for (const [path, lines] of arrays(copy)) {
      expect(lines.length, path).toBeGreaterThan(0)
      for (const line of lines) {
        // Lists of objects (e.g. search examples): every field is a non-empty text.
        const texts = typeof line === 'object' && line !== null ? Object.values(line) : [line]
        for (const text of texts) expect(typeof text === 'string' && text.trim().length > 0, path).toBe(true)
      }
    }
  })

  it.each([
    ['budget.threshold', copy.budget.threshold, ['{categoria}', '{pct}']],
    ['budget.exceeded', copy.budget.exceeded, ['{categoria}']],
    ['recap.lines', copy.recap.lines, ['{mese}']],
    ['recap.topComment', copy.recap.topComment, ['{categoria}', '{quota}']],
  ])('keeps the placeholders in %s', (_path, lines, placeholders) => {
    for (const line of lines) for (const p of placeholders) expect(line, line).toContain(p)
  })

  it('offers 4 to 6 variants for the main jokes', () => {
    const lists = {
      'celebration.saved': copy.celebration.saved,
      'budget.threshold': copy.budget.threshold,
      'budget.exceeded': copy.budget.exceeded,
      'movements.empty': copy.movements.empty,
      'offline.lines': copy.offline.lines,
      'expense.deleted': copy.expense.deleted,
      'recurring.toConfirm': copy.recurring.toConfirm,
      'recap.lines': copy.recap.lines,
      'recap.topComment': copy.recap.topComment,
    }
    for (const [path, lines] of Object.entries(lists)) {
      expect(lines.length, path).toBeGreaterThanOrEqual(4)
      expect(lines.length, path).toBeLessThanOrEqual(6)
    }
  })

  it('keeps the easter egg text exactly as specified', () => {
    expect(copy.easterEgg.text).toBe('massì... 1000€ avanti o indietro...')
    expect(copy.app.secretSubtitle).toBe(copy.easterEgg.text)
  })

  it('fills placeholders', () => {
    expect(fill('{categoria} al {pct}%', { categoria: 'Salute', pct: 80 })).toBe('Salute al 80%')
    expect(fill('Ciao {nome}', {})).toBe('Ciao {nome}')
  })
})
