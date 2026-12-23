/** Typed numbers of the car fields: km (integers) and litres / €-per-litre (3 decimals). */

export const MAX_KM = 9_999_999
/** Thousandths of a litre / kg / kWh. */
export const MAX_QUANTITY = 1_000_000

/** "123.456" "123 456" "123456" → 123456; null when empty or not a whole number of km. */
export function parseKm(input: string): number | null {
  const text = input.replace(/km$/i, '').replace(/[\s\u00a0.’']/g, '')
  if (!/^\d+$/.test(text)) return null
  const km = Number(text)
  return km <= MAX_KM ? km : null
}

/**
 * "38,52" "38.52" "1,789" → thousandths (38520, 1789). The comma or the point
 * is always the decimal separator: nobody types thousands of litres.
 */
export function parseThousandths(input: string): number | null {
  const match = input.trim().match(/^(\d{1,4})(?:[.,](\d{0,3}))?$/)
  if (!match) return null
  const value = Number(match[1]) * 1000 + Number((match[2] ?? '').padEnd(3, '0'))
  return value > 0 && value <= MAX_QUANTITY ? value : null
}

/** 38520 → "38,52" (value shown back in a field). */
export function thousandthsToInput(value: number): string {
  return String(value / 1000).replace('.', ',')
}

const KM = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0, useGrouping: 'always' })
const DECIMALS = [1, 2, 3].map(
  (digits) =>
    new Intl.NumberFormat('it-IT', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: 'always',
    }),
)

/** 123456 → "123.456" */
export function formatKm(km: number): string {
  return KM.format(km)
}

export function formatDecimal(value: number, digits: 1 | 2 | 3): string {
  return DECIMALS[digits - 1].format(value)
}

/** € per unit from the amount and the quantity: 5000 cents, 27500 thousandths → 1.818… */
export function unitPrice(amountCents: number, quantity: number): number {
  return (amountCents * 10) / quantity
}

/** The quantity (thousandths) that amount buys at that price (thousandths of € per unit); null when out of range. */
export function quantityFor(amountCents: number, priceThousandths: number): number | null {
  const quantity = Math.round((amountCents * 10_000) / priceThousandths)
  return quantity > 0 && quantity <= MAX_QUANTITY ? quantity : null
}
