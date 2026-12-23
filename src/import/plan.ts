import type { Category, Expense } from '../data/types'
import { daysBetween } from '../lib/dates'
import { normalizeText } from '../lib/text'
import {
  amazonTitle,
  categoryForHints,
  knownMerchant,
  merchantKey,
  merchantTitle,
  productHints,
  type Suggestion,
} from './merchants'
import type { AmazonOrder, Movement, MovementKind, ParsedFile } from './parsers'

/**
 * From parsed files to what the review screen shows: each movement becomes a
 * row that is new, already there, or left out; new rows are grouped by shop
 * with a proposed category. Pure: the screen reads Firestore and writes.
 */

/** Out unless ticked: the details are elsewhere, or the money isn't spent yet. */
export const OFF_BY_DEFAULT: readonly MovementKind[] = ['paypal', 'wallet', 'cash', 'creditCard']
/** Never expenses. */
const NEVER: readonly MovementKind[] = ['income', 'investment', 'ignored']

export type RowStatus =
  /** To import. */
  | 'new'
  /** An expense with the same amount and a close date is already in the app. */
  | 'duplicate'
  /** Imported before (same fingerprint). */
  | 'imported'
  /** Left out unless ticked (see OFF_BY_DEFAULT). */
  | 'off'
  /** Pays a recurring expense already in the app (see recurring.ts, matchRecurring). */
  | 'recurring'

export interface ImportRow {
  /** Fingerprint, stored on the expense as importRef. */
  ref: string
  movement: Movement
  /** Member uid the expense is "inserita da". */
  owner: string
  /** Shop key: groups rows and names the learned rule. */
  key: string
  title: string
  status: RowStatus
  /** For duplicates, rows imported before and recurring ones: the expense already in the app. */
  duplicateOf?: string
  /** Amazon charge matched to its order(s): what was bought. */
  amazon?: { items: string[]; orders: string[] }
}

export interface ImportRule {
  key: string
  categoryId: string
  subcategoryId: string | null
  title: string
}

export interface CategoryContext {
  mains: readonly Category[]
  subcategoriesOf: (id: string) => Category[]
  categoryById: ReadonlyMap<string, Category>
}

/** FNV-1a: a short, stable hash (the description itself isn't stored). */
function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

/** Stable across re-imports of the same (or an overlapping) export. */
function fingerprints(movements: Movement[]): string[] {
  const seen = new Map<string, number>()
  return movements.map((m) => {
    // PayPal and Satispay have a transaction id: the most stable fingerprint.
    if (m.code) return `${m.source}:${m.code}`
    const base = `${m.source}:${m.date}:${m.amountCents}:${hash(normalizeText(m.description))}`
    // Two identical rows (two coffees, same bar, same day) stay two.
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return n === 1 ? base : `${base}:${n}`
  })
}

/** Who each movement belongs to: by card when the file mixes cards, else the file's owner. */
export interface Owners {
  file: string
  cards?: Record<string, string>
}

/** Days of tolerance between the bank date and an expense typed by hand. */
function window(key: string): number {
  // Amazon charges at shipping, days after the order.
  return key.startsWith('amazon') || key.startsWith('amzn') ? 10 : 3
}

export interface Plan {
  rows: ImportRow[]
  /** Movements that are never expenses (income, investments), by kind. */
  skipped: Partial<Record<MovementKind, number>>
}

export interface PlanOptions {
  /** Amazon order history, to name each Amazon charge. */
  amazonOrders?: readonly AmazonOrder[]
  /** Kinds to import like the others (e.g. the credit card debit, when there is a category for it). */
  include?: readonly MovementKind[]
}

export function planImport(
  files: { parsed: ParsedFile; owners: Owners }[],
  existing: readonly Expense[],
  options: PlanOptions = {},
): Plan {
  const skipped: Plan['skipped'] = {}
  const rows: ImportRow[] = []
  for (const { parsed, owners } of files) {
    const refs = fingerprints(parsed.movements)
    parsed.movements.forEach((m, i) => {
      if (NEVER.includes(m.kind)) {
        skipped[m.kind] = (skipped[m.kind] ?? 0) + 1
        return
      }
      const known = knownMerchant(m.merchant)
      rows.push({
        ref: refs[i],
        movement: m,
        owner: (m.card && owners.cards?.[m.card]) || owners.file,
        // Known shops group under their name ("AMZN Mktp" and "Amazon.it" are both Amazon).
        key: merchantKey(known?.title ?? m.merchant),
        title: known?.title ?? merchantTitle(m.merchant),
        status: OFF_BY_DEFAULT.includes(m.kind) && !options.include?.includes(m.kind) ? 'off' : 'new',
      })
    })
  }

  if (options.amazonOrders?.length) matchAmazonOrders(rows, options.amazonOrders)

  // Already imported (same fingerprint), then typed by hand (same amount, close date).
  const importedBy = new Map(existing.flatMap((e) => (e.importRef ? [[e.importRef, e.id] as const] : [])))
  // Bills still "Da confermare" are not paid yet: matchRecurring confirms them.
  const manual = existing.filter((e) => !e.importRef && e.status === 'confirmed')
  const used = new Set<string>()
  for (const row of rows) {
    const imported = importedBy.get(row.ref)
    if (imported) {
      row.status = 'imported'
      row.duplicateOf = imported
      continue
    }
    if (row.status !== 'new') continue
    const tolerance = window(row.key)
    const match = manual
      .filter(
        (e) =>
          !used.has(e.id) &&
          e.amountCents === row.movement.amountCents &&
          Math.abs(daysBetween(e.date, row.movement.date)) <= tolerance,
      )
      .sort(
        (a, b) => Math.abs(daysBetween(a.date, row.movement.date)) - Math.abs(daysBetween(b.date, row.movement.date)),
      )[0]
    if (match) {
      used.add(match.id)
      row.status = 'duplicate'
      row.duplicateOf = match.id
    }
  }
  rows.sort((a, b) => b.movement.date.localeCompare(a.movement.date))
  return { rows, skipped }
}

/**
 * The category proposed for a shop: the learned rule, else the starter
 * dictionary matched to the household's category names, else the category of
 * an expense already typed with that title.
 */
export function suggestCategory(
  row: Pick<ImportRow, 'key' | 'title' | 'movement' | 'amazon'>,
  rules: ReadonlyMap<string, ImportRule>,
  categories: CategoryContext,
  history: readonly Expense[],
): Suggestion | null {
  if (row.amazon) {
    const hints = productHints(row.amazon.items)
    return hints.length ? categoryForHints(hints, categories.mains, categories.subcategoriesOf) : null
  }
  const rule = rules.get(row.key)
  if (rule && categories.categoryById.get(rule.categoryId)?.parentId === null) {
    const sub = rule.subcategoryId ? categories.categoryById.get(rule.subcategoryId) : undefined
    return { categoryId: rule.categoryId, subcategoryId: sub?.parentId === rule.categoryId ? sub.id : null }
  }
  const known = knownMerchant(row.movement.merchant)
  const byName = known ? categoryForHints(known.hints, categories.mains, categories.subcategoriesOf) : null
  if (byName) return byName
  const firstWord = row.key.split(' ')[0]
  const typed = history.find((e) => {
    const title = normalizeText(e.title)
    return title !== '' && (title === normalizeText(row.title) || title.split(' ')[0] === firstWord)
  })
  if (typed && categories.categoryById.get(typed.categoryId)?.parentId === null) {
    return { categoryId: typed.categoryId, subcategoryId: typed.subcategoryId }
  }
  if (row.movement.kind === 'fee') {
    return categoryForHints(['banca', 'commission'], categories.mains, categories.subcategoriesOf)
  }
  return null
}

export interface ShopGroup {
  key: string
  title: string
  rows: ImportRow[]
  totalCents: number
}

/** Rows to decide on, grouped by shop, biggest total first. */
export function groupByShop(rows: readonly ImportRow[]): ShopGroup[] {
  const groups = new Map<string, ShopGroup>()
  for (const row of rows) {
    const group = groups.get(row.key) ?? { key: row.key, title: row.title, rows: [], totalCents: 0 }
    group.rows.push(row)
    group.totalCents += row.movement.amountCents
    groups.set(row.key, group)
  }
  return [...groups.values()].sort((a, b) => b.totalCents - a.totalCents)
}

/** Orders placed on the same day and charged together (two or three). */
function chargedTogether(orders: readonly AmazonOrder[], target: number): AmazonOrder[] | null {
  for (let i = 0; i < orders.length; i += 1) {
    for (let j = i + 1; j < orders.length; j += 1) {
      if (orders[i].date !== orders[j].date) continue
      if (orders[i].totalCents + orders[j].totalCents === target) return [orders[i], orders[j]]
      for (let k = j + 1; k < orders.length; k += 1) {
        const sum = orders[i].totalCents + orders[j].totalCents + orders[k].totalCents
        if (orders[k].date === orders[i].date && sum === target) return [orders[i], orders[j], orders[k]]
      }
    }
  }
  return null
}

/**
 * Each Amazon charge gets its order: same amount, ordered 0–10 days before
 * (Amazon charges at shipping), the closest first; else two or three orders of
 * the same day charged together. A matched charge becomes its own "shop",
 * named after what was bought, so it gets its own category.
 */
export function matchAmazonOrders(rows: ImportRow[], orders: readonly AmazonOrder[]): void {
  const used = new Set<string>()
  const lag = (o: AmazonOrder, row: ImportRow) => daysBetween(o.date, row.movement.date)
  const charges = rows.filter((r) => r.key === 'amazon').sort((a, b) => a.movement.date.localeCompare(b.movement.date))
  for (const row of charges) {
    const open = orders
      .filter((o) => !used.has(o.id) && lag(o, row) >= 0 && lag(o, row) <= 10)
      .sort((a, b) => lag(a, row) - lag(b, row))
    const single = open.find((o) => o.totalCents === row.movement.amountCents)
    const found = single ? [single] : chargedTogether(open, row.movement.amountCents)
    if (!found) continue
    // The biggest order names the charge.
    found.sort((a, b) => b.totalCents - a.totalCents)
    for (const o of found) used.add(o.id)
    const items = found.flatMap((o) => o.items)
    row.amazon = { items, orders: found.map((o) => o.id) }
    row.key = `amazon ${found[0].id}`
    row.title = amazonTitle(items)
  }
}

/** A charge matched to an Amazon order: its own group, never a learned rule. */
export function isAmazonOrderKey(key: string): boolean {
  return /^amazon \S*\d/.test(key)
}

/** A title that says nothing about what was bought: "Amazon", "AMZN Mktp…", empty. */
function isGenericAmazonTitle(title: string): boolean {
  const t = normalizeText(title)
  return t === '' || (/^(amazon|amzn)\b/.test(t) && !t.includes('·'))
}

/** An Amazon expense already in the app that its order can complete. */
export interface AmazonCompletion {
  expense: Expense
  row: ImportRow
  /** New title (null: keep the one typed by hand). */
  title: string | null
  /** New note (null: it already lists the products). */
  note: string | null
  /** Category from the product, when the title was generic and it differs. */
  suggestion: Suggestion | null
}

/**
 * Expenses already in the app (imported before, or typed by hand) whose Amazon
 * charge now has its order: a generic title becomes the product, the products
 * go into the note, and the category is proposed from the product. A title
 * typed by hand is kept.
 */
export function amazonCompletions(
  rows: readonly ImportRow[],
  existing: readonly Expense[],
  categories: CategoryContext,
): AmazonCompletion[] {
  const byId = new Map(existing.map((e) => [e.id, e]))
  return rows.flatMap((row): AmazonCompletion[] => {
    if (!row.amazon || (row.status !== 'imported' && row.status !== 'duplicate') || !row.duplicateOf) return []
    const expense = byId.get(row.duplicateOf)
    if (!expense) return []
    const generic = isGenericAmazonTitle(expense.title)
    const products = row.amazon.items.join(' | ')
    const title = generic && expense.title !== row.title ? row.title : null
    const note = expense.note.includes(row.amazon.items[0] ?? products)
      ? null
      : (expense.note ? `${expense.note}\n${products}` : products).slice(0, 1000)
    const proposed = generic ? suggestCategory(row, new Map(), categories, []) : null
    const suggestion =
      proposed && (proposed.categoryId !== expense.categoryId || proposed.subcategoryId !== expense.subcategoryId)
        ? proposed
        : null
    return title || note || suggestion ? [{ expense, row, title, note, suggestion }] : []
  })
}
