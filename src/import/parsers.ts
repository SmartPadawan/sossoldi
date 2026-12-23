import { csvRecords } from './csv'

/**
 * Bank and PayPal exports → one list of movements with the same shape.
 * Formats seen in real exports (docs/IMPORT_ESTRATTI_CONTO.md): Crédit
 * Agricole (;), its credit cards (;), Banca Etica (,), PayPal (quoted, BOM),
 * Satispay (,). Pure: no Firestore.
 */

export type SourceKind = 'creditagricole' | 'cartacredito' | 'bancaetica' | 'paypal' | 'satispay'

export type MovementKind =
  /** Card payment, online purchase. */
  | 'purchase'
  /** Direct debit, pagoPA, standing order. */
  | 'debit'
  /** Outgoing bank transfer. */
  | 'transfer'
  /** Bank fees, stamp duty. */
  | 'fee'
  /** PayPal payment to a person (a share, a present). */
  | 'person'
  // Out by default (details elsewhere, or money that isn't spent yet):
  /** Bank line paid through PayPal: the PayPal export has the real shop. */
  | 'paypal'
  /** Wallet top-up (Satispay). */
  | 'wallet'
  /** Cash withdrawal. */
  | 'cash'
  /** Monthly credit card debit (the card statement has the details). */
  | 'creditCard'
  // Never imported:
  | 'income'
  | 'investment'
  | 'ignored'

export interface Movement {
  source: SourceKind
  /** Position in the file: part of the fingerprint when two rows are identical. */
  line: number
  /** Purchase date "YYYY-MM-DD" (the one in the text when the bank books it later). */
  date: string
  /** Money out in cents (> 0). Incoming money has kind "income". */
  amountCents: number
  kind: MovementKind
  /** Who got (or sent) the money, as written by the bank. */
  merchant: string
  description: string
  /** Last 4 digits of the card, when the bank says it. */
  card: string | null
  /** PayPal and Satispay: transaction code (PayPal: also the one it refers to, for refunds and conversions). */
  code?: string
  refCode?: string
}

export interface ParsedFile {
  source: SourceKind
  movements: Movement[]
  /** First and last date. */
  from: string
  to: string
}

export class UnknownFormatError extends Error {}

// ---- helpers --------------------------------------------------------------------

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** "27/09/2026", "27/09/26", "7/9/2026" → "2026-09-27" (null if not a date). */
export function dateFromItalian(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/)
  if (!m) return null
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])
  const month = Number(m[2])
  const day = Number(m[1])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

/** The purchase date written in the text ("DEL 27/09/26"), if any. */
function dateInText(text: string): string | null {
  const m = text.match(/\bDEL (\d{2}\/\d{2}\/\d{2,4})\b/)
  return m ? dateFromItalian(m[1]) : null
}

/** "'-1.234,56", "-12.20" (dot as decimal: Banca Etica), "12,5" → signed cents. */
export function centsFromText(text: string, decimal: ',' | '.'): number | null {
  let t = text.replace(/['\s€]/g, '')
  if (!t) return null
  t = decimal === ',' ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')
  const value = Number(t)
  return Number.isFinite(value) ? Math.round(value * 100) : null
}

function firstMatch(text: string, pattern: RegExp): string | null {
  const m = text.match(pattern)
  return m ? m[1].trim() : null
}

function span(movements: Movement[]): { from: string; to: string } {
  const dates = movements.map((m) => m.date).sort()
  return { from: dates[0] ?? '', to: dates[dates.length - 1] ?? '' }
}

// ---- Crédit Agricole -------------------------------------------------------------

const CA_HEADER = ['Data Op.', 'Data Val.', 'Causale', 'Descrizione', 'Importo']

function creditAgricoleKind(causale: string, text: string, cents: number): MovementKind {
  const t = text.toUpperCase()
  if (cents > 0) return 'income'
  if (/SCALABLE|FONDI|TITOLI|RATA PAC/.test(t) || causale.includes('COMPRAVENDITA')) return 'investment'
  if (causale.includes('CARTE CREDITO') || /SPESE CARTA DI CREDITO/.test(t)) return 'creditCard'
  if (causale.includes('PRELIEVO')) return 'cash'
  if (/PAYPAL/.test(t)) return 'paypal'
  if (/SATISPAY/.test(t)) return 'wallet'
  if (causale.includes('COMMISSIONI') || causale.includes('INTERESSI') || causale.includes('IMPOSTA')) return 'fee'
  if (causale.includes('POS')) return 'purchase'
  if (causale.includes('DISPOSIZIONE') || causale.includes('BONIFICO')) return 'transfer'
  return 'debit'
}

function creditAgricoleMerchant(causale: string, text: string): string {
  if (causale.includes('COMMISSIONI') || causale.includes('INTERESSI')) return 'Crédit Agricole'
  if (/FASTPAY/i.test(text)) return 'Telepass pedaggi'
  return (
    // POS: "... C/O BAR ROMA MILANO ITA" or "C/O 000000000001 ROSSI MARIA - MILANO"
    firstMatch(text, /C\/O (?:\d{6,} )?(.+?)(?: - [^-]+| [A-Z]{3})?$/) ??
    firstMatch(text, /SDD A : (.+?)(?: \d{6,}| ADDEBITO|\/PAYPAL|$)/) ??
    firstMatch(text, /A FAVORE: (.+?) CAUSALE/) ??
    firstMatch(text, /\d{9,} (.+?) V\/ORDINE/) ??
    firstMatch(text, /^ORD:(.+?) DT\.ORD/) ??
    text
  )
}

function parseCreditAgricole(text: string): Movement[] {
  return csvRecords(text, ';').flatMap((r, line): Movement[] => {
    const cents = centsFromText(r['Importo'] ?? '', ',')
    const booked = dateFromItalian(r['Data Op.'] ?? '')
    if (cents === null || cents === 0 || !booked) return []
    const causale = (r['Causale'] ?? '').toUpperCase().replace(/\s+/g, ' ').trim()
    const description = (r['Descrizione'] ?? '').replace(/\s+/g, ' ').trim()
    const kind = creditAgricoleKind(causale, description, cents)
    return [
      {
        source: 'creditagricole',
        line,
        date: dateInText(description) ?? booked,
        amountCents: Math.abs(cents),
        kind,
        merchant: creditAgricoleMerchant(causale, description),
        description,
        card: firstMatch(description, /\*{4}(\d{4})/) ?? firstMatch(description, /CARTA (?:N\.)?\d{4}(\d{4})\b/),
      },
    ]
  })
}

// ---- Crédit Agricole credit cards ("Lista Movimenti Carte di Credito") ------------

const CARD_HEADER = ['Data operazione', 'Carta', 'Descrizione', 'Importo']

/**
 * One row per purchase, with its own date: the details of the monthly card
 * debit ("PAG. PER UTILIZZO CARTE CREDITO" on the bank account). Amounts are
 * positive for purchases, negative for refunds.
 */
function parseCreditCard(text: string): Movement[] {
  return csvRecords(text, ';').flatMap((r, line): Movement[] => {
    const cents = centsFromText(r['Importo'] ?? '', ',')
    const date = dateFromItalian(r['Data operazione'] ?? '')
    if (cents === null || cents === 0 || !date) return []
    const description = (r['Descrizione'] ?? '').replace(/\s+/g, ' ').trim()
    return [
      {
        source: 'cartacredito',
        line,
        date,
        amountCents: Math.abs(cents),
        kind: cents > 0 ? 'purchase' : 'income',
        merchant: description,
        description,
        card: firstMatch(r['Carta'] ?? '', /(\d{4})\s*$/),
      },
    ]
  })
}

// ---- Banca Etica -----------------------------------------------------------------

const BE_HEADER = ['Data contabile', 'Valuta', 'Dare', 'Avere', 'Divisa', 'Causale', 'Descrizione']

/** Causale codes of Banca Etica. */
function bancaEticaKind(code: string, text: string, cents: number): MovementKind {
  const t = text.toUpperCase()
  if (cents > 0) return 'income'
  if (['6N', '0Q', '0R'].includes(code) || /SCALABLE|FONDI COMUNI|TIME DEPOSIT/.test(t)) return 'investment'
  if (/PAYPAL/.test(t)) return 'paypal'
  if (/SATISPAY/.test(t)) return 'wallet'
  if (code === '(2') return 'purchase'
  if (code === 'TE') return 'debit'
  if (code === 'TP') return 'debit'
  if (/PRELIEVO/.test(t)) return 'cash'
  if (['49', '4Y', '4K', 'KK', '6K', '18'].includes(code) || /COMMISSION|BOLLO|COMPETENZE|CANONE/.test(t)) return 'fee'
  return 'transfer'
}

function bancaEticaMerchant(kind: MovementKind, text: string): string {
  if (kind === 'fee') return 'Banca Etica'
  return (
    firstMatch(text, /C\/O (.+?) CARTA N\./) ??
    // "ADDEBITO DIRETTO CORE RCUR Prg.Car.: 000000000000001 ILIAD-ABCDEF-1 ILIAD -"
    firstMatch(text, /Prg\.Car\.: \d+ \S+ (.+?)(?: -|$)/) ??
    firstMatch(text, /DISPOSIZIONE PERIODICA CONTINUATIVA (.+?) Bonifico/i) ??
    firstMatch(text, /A VOSTRO FAVORE (.+?) IND\.ORD/) ??
    text
  )
}

function parseBancaEtica(text: string): Movement[] {
  return csvRecords(text, ',').flatMap((r, line): Movement[] => {
    const cents = centsFromText(r['Dare'] || r['Avere'] || '', '.')
    const booked = dateFromItalian(r['Data contabile'] ?? '')
    if (cents === null || cents === 0 || !booked) return []
    const description = (r['Descrizione'] ?? '').replace(/\s+/g, ' ').trim()
    const kind = bancaEticaKind(r['Causale'] ?? '', description, cents)
    return [
      {
        source: 'bancaetica',
        line,
        date: dateInText(description) ?? booked,
        amountCents: Math.abs(cents),
        kind,
        merchant: bancaEticaMerchant(kind, description),
        description,
        card: firstMatch(description, /\*{6}(\d{4})/),
      },
    ]
  })
}

// ---- PayPal ----------------------------------------------------------------------

const PAYPAL_HEADER = ['Data', 'Ora', 'Fuso orario', 'Descrizione', 'Valuta', 'Lordo']

/** Rows that only move money around inside PayPal. */
const PAYPAL_TECHNICAL = [
  'bonifico bancario sul conto paypal',
  'blocco conto',
  'storno di blocco',
  'trasferimento avviato',
  'conversione di valuta',
]

function parsePaypal(text: string): Movement[] {
  const rows = csvRecords(text, ',')
  const cents = (r: Record<string, string>) => centsFromText(r['Lordo'] ?? '', ',') ?? 0
  const isConversion = (r: Record<string, string>) => /conversione di valuta/i.test(r['Descrizione'] ?? '')
  // Foreign currency: the euro amount is on the EUR conversion row pointing at the payment.
  const euroFor = new Map<string, number>()
  for (const r of rows) {
    if (isConversion(r) && r['Valuta'] === 'EUR' && cents(r) < 0) {
      euroFor.set(r['Codice transazione di riferimento'] ?? '', -cents(r))
    }
  }
  return rows.flatMap((r, line): Movement[] => {
    const type = (r['Descrizione'] ?? '').toLowerCase()
    const date = dateFromItalian(r['Data'] ?? '')
    const amount = cents(r)
    if (!date || amount === 0 || PAYPAL_TECHNICAL.some((t) => type.startsWith(t))) return []
    const code = r['Codice transazione'] ?? ''
    let out = -amount
    if (r['Valuta'] !== 'EUR') {
      const euro = euroFor.get(code)
      if (euro === undefined) return []
      out = amount < 0 ? euro : -euro
    }
    const name = r['Nome'] || r['Indirizzo email mittente'] || 'PayPal'
    const isRefund = type.startsWith('rimborso')
    let kind: MovementKind
    if (out < 0) kind = 'income'
    else if (type.startsWith('pagamento da cellulare') || type.startsWith('pagamento generico')) kind = 'person'
    else kind = 'purchase'
    return [
      {
        source: 'paypal',
        line,
        date,
        amountCents: Math.abs(out),
        // A refund is income here; applyPaypalRefunds nets it against its payment.
        kind: isRefund ? 'income' : kind,
        merchant: name,
        description: `${r['Descrizione'] ?? ''} · ${name}`,
        card: null,
        code,
        refCode: r['Codice transazione di riferimento'] || undefined,
      },
    ]
  })
}

/** Refunds reduce the payment they refer to (a fully refunded one disappears). */
export function applyPaypalRefunds(movements: Movement[]): Movement[] {
  const refunded = new Map<string, number>()
  for (const m of movements) {
    if (m.source === 'paypal' && m.kind === 'income' && m.refCode && /^rimborso/i.test(m.description)) {
      refunded.set(m.refCode, (refunded.get(m.refCode) ?? 0) + m.amountCents)
    }
  }
  return movements.flatMap((m) => {
    const back = m.code ? refunded.get(m.code) : undefined
    if (!back || m.kind === 'income') return [m]
    const left = m.amountCents - back
    return left > 0 ? [{ ...m, amountCents: left }] : []
  })
}

// ---- Satispay --------------------------------------------------------------------

const SATISPAY_HEADER = ['Data', 'Nome', 'Descrizione', 'Importo', 'Tipo', 'Stato', 'Disponibilit']

/**
 * Satispay app export ("Transactions"): one row per payment, the type with an
 * emoji ("👤 a una Persona", "🏛️ PagoPA", "🏦 Dalla Banca"), a status
 * ("✅ Approvato", "❌ Annullato") and an id. Top-ups from the bank only move
 * money (the bank has them as "wallet", left out); cancelled rows never happened.
 */
function parseSatispay(text: string): Movement[] {
  return csvRecords(text, ',').flatMap((r, line): Movement[] => {
    const status = (r['Stato'] ?? '').toLowerCase()
    const cents = centsFromText(r['Importo'] ?? '', ',')
    const date = dateFromItalian((r['Data'] ?? '').trim().split(' ')[0] ?? '')
    if (!status.includes('approvat') || cents === null || cents === 0 || !date) return []
    const type = (r['Tipo'] ?? '').toLowerCase()
    const name = (r['Nome'] ?? '').trim() || 'Satispay'
    let kind: MovementKind
    if (/banca/.test(type)) kind = 'ignored'
    else if (cents > 0) kind = 'income'
    else if (/persona/.test(type)) kind = 'person'
    else if (/pagopa|bollettin|f24/.test(type)) kind = 'debit'
    else kind = 'purchase'
    const id = Object.entries(r).find(([k]) => k.startsWith('ID'))?.[1] ?? ''
    return [
      {
        source: 'satispay',
        line,
        date,
        amountCents: Math.abs(cents),
        kind,
        merchant: name,
        description: [r['Tipo'], name, r['Descrizione']].filter(Boolean).join(' · '),
        card: null,
        code: id || undefined,
      },
    ]
  })
}

// ---- entry point -------------------------------------------------------------------

function hasHeader(firstLine: string, header: string[]): boolean {
  const line = firstLine.replace(/^﻿/, '')
  return header.every((h) => line.includes(h))
}

// ---- Amazon order history ---------------------------------------------------------

/**
 * Amazon order history (the CSV of the "Amazon Order History Reporter"
 * extension, or similar): not money movements, but it names what each
 * Amazon charge was. See plan.ts, matchAmazonOrders.
 */
export interface AmazonOrder {
  id: string
  date: string
  totalCents: number
  items: string[]
}

const AMAZON_HEADER = ['orderId', 'orderPlaced', 'total', 'itemTitles']

const MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  gennaio: 1,
  febbraio: 2,
  marzo: 3,
  aprile: 4,
  maggio: 5,
  giugno: 6,
  luglio: 7,
  agosto: 8,
  settembre: 9,
  ottobre: 10,
  novembre: 11,
  dicembre: 12,
}

/** "19 September 2026" or "19 settembre 2026" → "2026-09-19". */
function dateFromWords(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2}) ([a-zà-ù]+) (\d{4})$/i)
  const month = m ? MONTHS[m[2].toLowerCase()] : undefined
  return m && month ? `${m[3]}-${pad(month)}-${pad(Number(m[1]))}` : dateFromItalian(text)
}

export function isAmazonOrders(text: string): boolean {
  return hasHeader(text.split(/\r?\n/, 1)[0] ?? '', AMAZON_HEADER)
}

export function parseAmazonOrders(text: string): AmazonOrder[] {
  return csvRecords(text, ',').flatMap((r): AmazonOrder[] => {
    const date = dateFromWords(r['orderPlaced'] ?? '')
    const total = (r['total'] ?? '').replace(/[€\s]/g, '')
    // "15.98" or "15,98": the last separator before two digits is the decimal one.
    const cents = centsFromText(total, /,\d{2}$/.test(total) ? ',' : '.')
    if (!date || !cents || cents <= 0) return []
    const items = (r['itemTitles'] ?? '')
      .split(' | ')
      .map((t) => t.trim())
      .filter(Boolean)
    return [{ id: r['orderId'] ?? '', date, totalCents: cents, items }]
  })
}

export function parseBankFile(text: string): ParsedFile {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  let source: SourceKind
  let movements: Movement[]
  if (hasHeader(firstLine, CARD_HEADER)) {
    source = 'cartacredito'
    movements = parseCreditCard(text)
  } else if (hasHeader(firstLine, CA_HEADER)) {
    source = 'creditagricole'
    movements = parseCreditAgricole(text)
  } else if (hasHeader(firstLine, BE_HEADER)) {
    source = 'bancaetica'
    movements = parseBancaEtica(text)
  } else if (hasHeader(firstLine, SATISPAY_HEADER)) {
    source = 'satispay'
    movements = parseSatispay(text)
  } else if (hasHeader(firstLine, PAYPAL_HEADER)) {
    source = 'paypal'
    movements = applyPaypalRefunds(parsePaypal(text))
  } else {
    throw new UnknownFormatError('Unknown bank export')
  }
  return { source, movements, ...span(movements) }
}
