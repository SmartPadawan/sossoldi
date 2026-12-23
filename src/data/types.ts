import { z } from 'zod'
import { MAX_ACCOUNTS, MAX_BALANCE_CENTS, type AccountBalance } from '../balance/bilancio'
import { CAR_FUELS, ENERGIES, type CarFuel, type Energy } from '../cars/fuels'
import { MAX_KM, MAX_QUANTITY } from '../cars/numbers'
import { isYmd } from '../lib/dates'
import { FREQUENCY_TYPES, type Frequency } from '../recurring/schedule'

// ---- Firestore document shapes (validated when read) ----------------------

const ymd = z.string().refine(isYmd, 'data non valida')
const timestampLike = z.custom<{ toDate: () => Date }>(
  (value) => typeof (value as { toDate?: unknown })?.toDate === 'function',
)

export const categoryDocSchema = z.object({
  name: z.string().min(1).max(40),
  parentId: z.string().nullable(),
  icon: z.string(),
  color: z.string(),
  order: z.number(),
  isSystem: z.boolean(),
  animationKey: z.string().nullable(),
  budgetMonthlyCents: z.number().int().positive().nullable().optional(),
  alertThresholds: z.array(z.number()).nullable().optional(),
  /** What its expenses can have: 730 deduction, warranty, or nothing. */
  special: z.enum(['deductible', 'warranty', 'none']).nullable().optional(),
  /** Its expenses stay in the lists but out of totals, budgets, charts and reports. */
  outOfTotals: z.boolean().optional(),
  /** Its expenses can be linked to a car ("fuel": with km and litres). */
  car: z.enum(['fuel', 'car', 'none']).nullable().optional(),
})

export const receiptSchema = z.object({
  path: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  sizeBytes: z.number().int(),
  uploadedAt: timestampLike.nullable(),
})

/** What a refuel adds to its expense; the quantity may be filled in later. */
const refuelSchema = z.object({
  energy: z.enum(ENERGIES),
  /** Thousandths of a litre, kg or kWh. */
  quantity: z.number().int().positive().max(MAX_QUANTITY).nullable(),
  /** Filled to the brim: consumption is measured between two of these. */
  full: z.boolean(),
})

/** Tax = bollo. */
export const CAR_DEADLINES = ['tax', 'insurance', 'inspection', 'service'] as const
export type CarDeadline = (typeof CAR_DEADLINES)[number]

const odometer = z.number().int().min(0).max(MAX_KM)

export const expenseDocSchema = z.object({
  title: z.string().max(40),
  amountCents: z.number().int().positive(),
  date: ymd,
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable(),
  note: z.string(),
  receipt: receiptSchema.nullable(),
  receiptPending: z.boolean(),
  status: z.enum(['confirmed', 'pending', 'skipped']),
  recurringId: z.string().nullable(),
  dueDate: ymd.nullable(),
  postponedTo: ymd.nullable(),
  /** Older expenses (and recurring occurrences) may not have it. */
  eventId: z.string().nullable().optional(),
  /** Tax-deductible (730); missing or null = not decided yet. */
  deductible: z.boolean().nullable().optional(),
  /** Warranty expiry, for purchases worth keeping the receipt of. */
  warrantyUntil: ymd.nullable().optional(),
  /** Fingerprint of the bank movement it was imported from (src/import). */
  importRef: z.string().nullable().optional(),
  /** The car it was spent on (Altro › Auto). */
  carId: z.string().nullable().optional(),
  odometerKm: odometer.nullable().optional(),
  refuel: refuelSchema.nullable().optional(),
  /** The car's bollo, insurance, inspection or service it paid for. */
  carDeadline: z.enum(CAR_DEADLINES).nullable().optional(),
  createdBy: z.string(),
  createdAt: timestampLike.nullable(),
  updatedBy: z.string(),
  updatedAt: timestampLike.nullable(),
})

export const eventDocSchema = z.object({
  name: z.string().min(1).max(40),
  /** Closed events leave the pickers and the "+" fan; missing = open. */
  closed: z.boolean().optional(),
  /** Archived (always closed too): out of the list, in "Archivio"; missing = not archived. */
  archived: z.boolean().optional(),
  createdBy: z.string(),
  createdAt: timestampLike.nullable(),
  updatedBy: z.string(),
  updatedAt: timestampLike.nullable(),
})

export const CAR_DOCUMENTS = ['registrationFront', 'registrationBack', 'insurance'] as const
export type CarDocument = (typeof CAR_DOCUMENTS)[number]

const carDocumentsSchema = z.object({
  registrationFront: receiptSchema.nullable(),
  registrationBack: receiptSchema.nullable(),
  insurance: receiptSchema.nullable(),
})

export const carDeadlinesSchema = z.object({
  /** First registration: the first inspection is counted from here. */
  registeredOn: ymd.nullable(),
  tax: ymd.nullable(),
  insurance: ymd.nullable(),
  insuranceMonths: z.union([z.literal(6), z.literal(12)]),
  insurer: z.string().max(40),
  inspection: ymd.nullable(),
  service: ymd.nullable(),
  serviceKm: odometer.nullable(),
  serviceEveryMonths: z.number().int().min(1).max(60).nullable(),
  serviceEveryKm: odometer.nullable(),
})

/** Next due dates of a car (null = not tracked), and what they are counted from. */
export type CarDeadlines = z.infer<typeof carDeadlinesSchema>

/** cars/{id}: a car of the house (Altro › Auto). */
export const carDocSchema = z.object({
  name: z.string().min(1).max(40),
  icon: z.string(),
  color: z.string(),
  fuel: z.enum(CAR_FUELS),
  plate: z.string().max(12),
  /** Odometer on startDate, the day the car was added. */
  initialKm: odometer,
  startDate: ymd,
  /** "Concludi utilizzo": out of the pickers from then on. */
  endDate: ymd.nullable(),
  endKm: odometer.nullable(),
  documents: carDocumentsSchema,
  /** Came later: missing or null = none set. */
  deadlines: carDeadlinesSchema.nullable().optional(),
  createdBy: z.string(),
  createdAt: timestampLike.nullable(),
  updatedBy: z.string(),
  updatedAt: timestampLike.nullable(),
})

const frequencySchema = z.object({
  type: z.enum(FREQUENCY_TYPES),
  dayOfMonth: z.number().int().min(1).max(31),
  months: z.array(z.number().int().min(1).max(12)).optional(),
})

export const recurringDocSchema = z.object({
  title: z.string().min(1).max(40),
  amountCents: z.number().int().positive(),
  amountType: z.enum(['fixed', 'variable']),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable(),
  note: z.string(),
  frequency: frequencySchema,
  startDate: ymd,
  endDate: ymd.nullable(),
  active: z.boolean(),
  generatedThrough: ymd,
  /** Came later: its occurrences are linked to this car. */
  carId: z.string().nullable().optional(),
  createdBy: z.string(),
  createdAt: timestampLike.nullable(),
  updatedBy: z.string(),
  updatedAt: timestampLike.nullable(),
})

export const shortcutDocSchema = z.object({
  title: z.string().min(1).max(40),
  /** null: the amount is typed each time (the form opens). */
  amountCents: z.number().int().positive().nullable(),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable(),
  note: z.string(),
  /** Its own icon in the fan and the list; missing or null = the (sub)category's. */
  icon: z.string().min(1).max(60).nullable().optional(),
  order: z.number(),
  createdBy: z.string(),
  createdAt: timestampLike.nullable(),
  updatedBy: z.string(),
  updatedAt: timestampLike.nullable(),
})

const accountBalanceSchema = z.object({
  name: z.string().trim().min(1).max(40),
  amountCents: z.number().int().min(-MAX_BALANCE_CENTS).max(MAX_BALANCE_CENTS),
  /** Came later: missing = cash. */
  investment: z.boolean().optional(),
})

/** balances/{year}: the money on the accounts at 31 December of that year (Altro › Bilancio). */
export const balancesDocSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  accounts: z.array(accountBalanceSchema).min(1).max(MAX_ACCOUNTS),
  createdBy: z.string(),
  createdAt: timestampLike.nullable(),
  updatedBy: z.string(),
  updatedAt: timestampLike.nullable(),
})

export const memberDocSchema = z.object({
  email: z.string(),
  displayName: z.string(),
  avatarColor: z.string(),
  easterEggFound: z.boolean(),
})

// ---- App-side models --------------------------------------------------------

export interface Category {
  id: string
  name: string
  parentId: string | null
  icon: string
  color: string
  order: number
  isSystem: boolean
  animationKey: string | null
  budgetMonthlyCents: number | null
  alertThresholds: number[]
  /** null = not chosen: a subcategory follows its main category. */
  special: CategorySpecial | null
  /** Out of totals, budgets, charts and reports (still listed). A main one takes its subcategories with it. */
  outOfTotals: boolean
  /** null = not chosen: its name decides, or its main category (see cars/relation.ts). */
  car: CarRelation | null
}

/** A refuel, another expense of a car, or nothing to do with one. */
export type CarRelation = 'fuel' | 'car' | 'none'

/** "Detraibile (730)", "In garanzia", or neither. */
export type CategorySpecial = 'deductible' | 'warranty' | 'none'

export type ExpenseStatus = 'confirmed' | 'pending' | 'skipped'

export interface Expense {
  id: string
  title: string
  amountCents: number
  date: string
  categoryId: string
  subcategoryId: string | null
  note: string
  /** Uploaded photo, if any. */
  receipt: ReceiptInfo | null
  /** A photo is waiting in a phone's upload queue. */
  receiptPending: boolean
  /** receipt !== null || receiptPending */
  hasReceipt: boolean
  status: ExpenseStatus
  recurringId: string | null
  dueDate: string | null
  postponedTo: string | null
  /** The event it belongs to ("Vacanza Puglia 2026"), if any. */
  eventId: string | null
  /** Tax-deductible (730): null = nobody said yet. */
  deductible: boolean | null
  /** Warranty expiry "YYYY-MM-DD", if tracked. */
  warrantyUntil: string | null
  /** Imported from a bank export: the movement's fingerprint. */
  importRef: string | null
  /** The car it was spent on, if any. */
  carId: string | null
  odometerKm: number | null
  /** Refuels only. */
  refuel: RefuelInfo | null
  /** The car's bollo, insurance, inspection or service it paid for. */
  carDeadline: CarDeadline | null
  createdBy: string
  createdAt: Date | null
  updatedBy: string
  updatedAt: Date | null
  /** Written locally, not yet confirmed by the server (offline). */
  pendingSync: boolean
}

export interface RefuelInfo {
  energy: Energy
  /** Thousandths of a litre, kg or kWh; null = not written down. */
  quantity: number | null
  full: boolean
}

export interface Car {
  id: string
  name: string
  icon: string
  color: string
  fuel: CarFuel
  plate: string
  initialKm: number
  startDate: string
  /** Not null = no longer used ("Concludi utilizzo"). */
  endDate: string | null
  endKm: number | null
  documents: Record<CarDocument, ReceiptInfo | null>
  deadlines: CarDeadlines
  createdBy: string
  createdAt: Date | null
}

/** A group of expenses across categories, with its own total. */
export interface SpendingEvent {
  id: string
  name: string
  closed: boolean
  /** In the archive: out of the events list (closed too). */
  archived: boolean
  createdBy: string
  createdAt: Date | null
}

/** A ready-made expense ("Caffè · 1,20 €"): from the "+" fan or the app icon. */
export interface Shortcut {
  id: string
  title: string
  /** null: no fixed amount, the form opens to type it. */
  amountCents: number | null
  categoryId: string
  subcategoryId: string | null
  note: string
  /** Its own icon (fan, list); null = the one of its (sub)category. The expense keeps the category's. */
  icon: string | null
  /** Position in the list: the first ones go in the fan and on the app icon. */
  order: number
  createdBy: string
}

/** The balances at 31 December of a year, one per account (only their sum counts). */
export interface YearEndBalances {
  year: number
  accounts: AccountBalance[]
  createdBy: string
  updatedBy: string
  updatedAt: Date | null
}

export interface ReceiptInfo {
  path: string
  width: number
  height: number
  sizeBytes: number
}

export interface Member {
  uid: string
  email: string
  displayName: string
  avatarColor: string
  easterEggFound: boolean
}

export type AmountType = 'fixed' | 'variable'

export interface Recurring {
  id: string
  title: string
  /** For variable amounts, the estimate. */
  amountCents: number
  amountType: AmountType
  categoryId: string
  subcategoryId: string | null
  note: string
  frequency: Frequency
  startDate: string
  endDate: string | null
  active: boolean
  /** Occurrences up to this date (included) have been created. */
  generatedThrough: string
  carId: string | null
  createdBy: string
  createdAt: Date | null
  updatedBy: string
  updatedAt: Date | null
  pendingSync: boolean
}

/** What the expense sheet edits. */
export const expenseInputSchema = z.object({
  title: z.string().trim().max(40),
  amountCents: z.number().int().positive().max(100_000_000),
  date: ymd,
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1).nullable(),
  note: z.string().trim().max(1000),
  eventId: z.string().min(1).nullable(),
  deductible: z.boolean().nullable(),
  warrantyUntil: ymd.nullable(),
  carId: z.string().min(1).nullable(),
  odometerKm: odometer.nullable(),
  refuel: refuelSchema.nullable(),
  carDeadline: z.enum(CAR_DEADLINES).nullable(),
})

export type ExpenseInput = z.infer<typeof expenseInputSchema>

/** What the shortcut sheet edits. */
export const shortcutInputSchema = z.object({
  title: z.string().trim().min(1).max(40),
  amountCents: z.number().int().positive().max(100_000_000).nullable(),
  categoryId: z.string().min(1),
  subcategoryId: z.string().min(1).nullable(),
  note: z.string().trim().max(1000),
  icon: z.string().min(1).max(60).nullable(),
})

export type ShortcutInput = z.infer<typeof shortcutInputSchema>

/** What the balances sheet writes. */
export const balancesInputSchema = z.array(accountBalanceSchema).min(1).max(MAX_ACCOUNTS)

/** What the recurring sheet edits. */
export const recurringInputSchema = z
  .object({
    title: z.string().trim().min(1).max(40),
    amountCents: z.number().int().positive().max(100_000_000),
    amountType: z.enum(['fixed', 'variable']),
    categoryId: z.string().min(1),
    subcategoryId: z.string().min(1).nullable(),
    note: z.string().trim().max(1000),
    frequency: frequencySchema,
    startDate: ymd,
    endDate: ymd.nullable(),
    carId: z.string().min(1).nullable(),
  })
  .refine((r) => r.endDate === null || r.endDate >= r.startDate, 'fine prima dell’inizio')
  .refine((r) => r.frequency.type !== 'specificMonths' || (r.frequency.months?.length ?? 0) > 0, 'nessun mese')

export type RecurringInput = z.infer<typeof recurringInputSchema>

/** What the car sheet edits. */
export const carInputSchema = z.object({
  name: z.string().trim().min(1).max(40),
  icon: z.string().min(1).max(64),
  color: z.string().min(1).max(32),
  fuel: z.enum(CAR_FUELS),
  plate: z.string().trim().max(12),
  initialKm: odometer,
  startDate: ymd,
})

export type CarInput = z.infer<typeof carInputSchema>
