import { MAX_AMOUNT_CENTS, parseAmountToCents } from '../lib/money'
import { normalizeText } from '../lib/text'

/**
 * What was typed in the Movimenti search box. Besides words (title and note)
 * it understands amounts:
 * - "12,50"  that exact amount (or the text "12,50" in title or note)
 * - ">100"   more than 100 €
 * - "<10"    less than 10 €
 * - "20-50"  from 20 to 50 € (both included)
 * Everything must match: "pizza >20" = pizzas above 20 €.
 */
export interface SearchQuery {
  /** Normalized words, all required in title or note. */
  words: string[]
  /** Bare numbers: the amount equals it, or the text contains it. */
  exact: { cents: number; text: string }[]
  /** Strict lower bound (">"), in cents. */
  above: number | null
  /** Strict upper bound ("<"), in cents. */
  below: number | null
  /** Inclusive range ("20-50"), in cents. */
  range: { min: number; max: number } | null
}

const EMPTY: SearchQuery = { words: [], exact: [], above: null, below: null, range: null }

function amount(text: string): number | null {
  return parseAmountToCents(text.replace(/€/g, ''))
}

export function parseSearch(input: string): SearchQuery {
  // "> 100" and "20 - 50": glue the operator to its number first.
  const glued = input
    .trim()
    .replace(/([<>])\s+/g, '$1')
    .replace(/(\d)\s*[-–]\s*(\d)/g, '$1-$2')
    .replace(/(\d)\s+€/g, '$1€')
  if (!glued) return EMPTY
  const query: SearchQuery = { words: [], exact: [], above: null, below: null, range: null }
  for (const token of glued.split(/\s+/)) {
    const op = token[0]
    if (op === '>' || op === '<') {
      const cents = amount(token.slice(1))
      if (cents !== null) {
        if (op === '>') query.above = cents
        else query.below = cents
        continue
      }
    }
    const rangeMatch = token.match(/^(.+?)[-–](.+)$/)
    if (rangeMatch) {
      const a = amount(rangeMatch[1])
      const b = amount(rangeMatch[2])
      if (a !== null && b !== null) {
        query.range = { min: Math.min(a, b), max: Math.max(a, b) }
        continue
      }
    }
    if (/^[0-9][0-9.,]*€?$/.test(token)) {
      const cents = amount(token)
      if (cents !== null && cents <= MAX_AMOUNT_CENTS) {
        query.exact.push({ cents, text: normalizeText(token.replace(/€/g, '')) })
        continue
      }
    }
    const word = normalizeText(token)
    if (word) query.words.push(word)
  }
  return query
}

export function isEmptySearch(query: SearchQuery): boolean {
  return (
    query.words.length === 0 &&
    query.exact.length === 0 &&
    query.above === null &&
    query.below === null &&
    query.range === null
  )
}

/** Normalizing thousands of titles at every key pressed would be felt: once per expense. */
const searchable = new WeakMap<object, string>()

function textOf(expense: { title: string; note: string }): string {
  let text = searchable.get(expense)
  if (text === undefined) {
    text = normalizeText(`${expense.title} ${expense.note}`)
    searchable.set(expense, text)
  }
  return text
}

export function matchesSearch(
  expense: { title: string; note: string; amountCents: number },
  query: SearchQuery,
): boolean {
  const text = textOf(expense)
  const cents = expense.amountCents
  return (
    query.words.every((w) => text.includes(w)) &&
    query.exact.every((x) => cents === x.cents || text.includes(x.text)) &&
    (query.above === null || cents > query.above) &&
    (query.below === null || cents < query.below) &&
    (query.range === null || (cents >= query.range.min && cents <= query.range.max))
  )
}

export interface SearchSuggestion {
  label: string
  value: string
}

/**
 * Chips under the search box. Empty box: examples of what it understands.
 * A bare number: the same number as "more than", "less than" or "around".
 */
export function searchSuggestions(
  input: string,
  labels: { above: string; below: string; around: string; examples: readonly SearchSuggestion[] },
  format: (cents: number) => string,
  fill: (template: string, values: Record<string, string>) => string,
): readonly SearchSuggestion[] {
  const text = input.trim()
  if (!text) return labels.examples
  if (!/^[0-9][0-9.,]*$/.test(text)) return []
  const cents = amount(text)
  if (cents === null) return []
  const plain = text.replace(/[.,]$/, '')
  // "Around": ±10%, at least ±1 €.
  const delta = Math.max(100, Math.round(cents / 10))
  const toInput = (c: number) => (c / 100).toFixed(c % 100 === 0 ? 0 : 2).replace('.', ',')
  return [
    { label: fill(labels.above, { importo: format(cents) }), value: `>${plain}` },
    { label: fill(labels.below, { importo: format(cents) }), value: `<${plain}` },
    {
      label: fill(labels.around, { importo: format(cents) }),
      value: `${toInput(Math.max(1, cents - delta))}-${toInput(cents + delta)}`,
    },
  ]
}
