/** Amounts are always integer cents. */

const EURO = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  // "1.234,56 €": it-IT skips grouping for 4-digit numbers by default.
  useGrouping: 'always',
})

const EURO_NO_CENTS = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})

/** 123456 → "1.234,56 €" */
export function formatCents(cents: number): string {
  return EURO.format(cents / 100)
}

/** 123456 → "1.235 €" (for large totals and chart labels). */
export function formatCentsRounded(cents: number): string {
  return EURO_NO_CENTS.format(Math.round(cents / 100))
}

export const MAX_AMOUNT_CENTS = 100_000_000

/**
 * Parses what the user typed into integer cents. Accepts comma or point as the
 * decimal separator and optional thousands separators:
 * "12" "12,5" "12.50" "1.234,56" "1,234.56" "1 234,56" "€ 12".
 * Returns null for anything invalid, zero or above 1.000.000 €.
 */
export function parseAmountToCents(input: string): number | null {
  const cents = parseCents(input)
  return cents === null || cents <= 0 || cents > MAX_AMOUNT_CENTS ? null : cents
}

/**
 * A balance at 31 December (Altro › Bilancio): like an amount, but it can be
 * zero or negative ("-350" for a credit card still to be charged).
 */
export function parseBalanceToCents(input: string, maxCents: number): number | null {
  const text = input.trim().replace(/^€\s*/, '')
  const negative = /^[-−]/.test(text)
  const cents = parseCents(negative ? text.slice(1) : text)
  if (cents === null || cents > maxCents) return null
  return negative && cents > 0 ? -cents : cents
}

/** Non-negative cents from what was typed, or null. */
function parseCents(input: string): number | null {
  const text = input.trim().replace(/^€|€$/g, '').replace(/[\s\u00a0]/g, '')
  if (!text || !/^[0-9.,]+$/.test(text)) return null

  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  let decimalSep: ',' | '.' | null = null
  if (lastComma >= 0 && lastDot >= 0) {
    decimalSep = lastComma > lastDot ? ',' : '.'
  } else if (lastComma >= 0) {
    // "1,234" with a single comma and 3 digits is still read as decimals
    // (Italian keyboards type the comma for decimals).
    decimalSep = (text.match(/,/g) ?? []).length === 1 ? ',' : null
  } else if (lastDot >= 0) {
    const dots = (text.match(/\./g) ?? []).length
    const after = text.length - lastDot - 1
    // "1.234" (one dot, three digits after) is a thousands separator.
    decimalSep = dots === 1 && after !== 3 ? '.' : null
  }

  let integerPart = text
  let fractionPart = ''
  if (decimalSep) {
    const index = text.lastIndexOf(decimalSep)
    integerPart = text.slice(0, index)
    fractionPart = text.slice(index + 1)
  }
  // Thousands separators: every group after the first has exactly 3 digits.
  const groups = integerPart.split(/[.,]/)
  if (groups.length > 1 && (groups[0] === '' || groups.slice(1).some((g) => g.length !== 3))) return null
  integerPart = groups.join('')
  if (/[.,]/.test(fractionPart) || fractionPart.length > 2) return null
  if (!integerPart && !fractionPart) return null

  const cents = Number(integerPart || '0') * 100 + Number(fractionPart.padEnd(2, '0') || '0')
  return Number.isSafeInteger(cents) ? cents : null
}

/** 123456 → "1234,56" (value shown back in the amount field). */
export function centsToInput(cents: number): string {
  const euros = Math.floor(cents / 100)
  const rest = cents % 100
  return rest === 0 ? String(euros) : `${euros},${String(rest).padStart(2, '0')}`
}
