import type { DocumentSnapshot, QueryDocumentSnapshot } from 'firebase/firestore'
import { NO_DEADLINES } from '../cars/deadlines'
import {
  balancesDocSchema,
  carDocSchema,
  categoryDocSchema,
  eventDocSchema,
  expenseDocSchema,
  memberDocSchema,
  recurringDocSchema,
  shortcutDocSchema,
  type Car,
  type Category,
  type Expense,
  type Member,
  type ReceiptInfo,
  type Recurring,
  type Shortcut,
  type SpendingEvent,
  type YearEndBalances,
} from './types'

type Snap = QueryDocumentSnapshot | DocumentSnapshot

function warn(kind: string, snap: Snap, error: unknown) {
  console.warn(`Ignoring malformed ${kind} ${snap.id}`, error)
}

export function toCategory(snap: Snap): Category | null {
  const parsed = categoryDocSchema.safeParse(snap.data())
  if (!parsed.success) {
    warn('category', snap, parsed.error)
    return null
  }
  const d = parsed.data
  return {
    id: snap.id,
    name: d.name,
    parentId: d.parentId,
    icon: d.icon,
    color: d.color,
    order: d.order,
    isSystem: d.isSystem,
    animationKey: d.animationKey,
    budgetMonthlyCents: d.budgetMonthlyCents ?? null,
    alertThresholds: d.alertThresholds ?? [80, 100],
    special: d.special ?? null,
    outOfTotals: d.outOfTotals ?? false,
    car: d.car ?? null,
  }
}

function photoInfo(photo: ReceiptInfo | null): ReceiptInfo | null {
  return photo ? { path: photo.path, width: photo.width, height: photo.height, sizeBytes: photo.sizeBytes } : null
}

export function toCar(snap: Snap): Car | null {
  const parsed = carDocSchema.safeParse(snap.data({ serverTimestamps: 'estimate' }))
  if (!parsed.success) {
    warn('car', snap, parsed.error)
    return null
  }
  const d = parsed.data
  return {
    id: snap.id,
    name: d.name,
    icon: d.icon,
    color: d.color,
    fuel: d.fuel,
    plate: d.plate,
    initialKm: d.initialKm,
    startDate: d.startDate,
    endDate: d.endDate,
    endKm: d.endKm,
    documents: {
      registrationFront: photoInfo(d.documents.registrationFront),
      registrationBack: photoInfo(d.documents.registrationBack),
      insurance: photoInfo(d.documents.insurance),
    },
    deadlines: d.deadlines ?? NO_DEADLINES,
    createdBy: d.createdBy,
    createdAt: d.createdAt?.toDate() ?? null,
  }
}

export function toExpense(snap: Snap): Expense | null {
  // "estimate": local writes get a provisional timestamp instead of null.
  const parsed = expenseDocSchema.safeParse(snap.data({ serverTimestamps: 'estimate' }))
  if (!parsed.success) {
    warn('expense', snap, parsed.error)
    return null
  }
  const d = parsed.data
  return {
    id: snap.id,
    title: d.title,
    amountCents: d.amountCents,
    date: d.date,
    categoryId: d.categoryId,
    subcategoryId: d.subcategoryId,
    note: d.note,
    receipt: photoInfo(d.receipt),
    receiptPending: d.receiptPending,
    hasReceipt: d.receipt !== null || d.receiptPending,
    status: d.status,
    recurringId: d.recurringId,
    dueDate: d.dueDate,
    postponedTo: d.postponedTo,
    eventId: d.eventId ?? null,
    deductible: d.deductible ?? null,
    warrantyUntil: d.warrantyUntil ?? null,
    importRef: d.importRef ?? null,
    carId: d.carId ?? null,
    odometerKm: d.odometerKm ?? null,
    refuel: d.refuel ?? null,
    carDeadline: d.carDeadline ?? null,
    createdBy: d.createdBy,
    createdAt: d.createdAt?.toDate() ?? null,
    updatedBy: d.updatedBy,
    updatedAt: d.updatedAt?.toDate() ?? null,
    pendingSync: snap.metadata.hasPendingWrites,
  }
}

export function toMember(snap: Snap): Member | null {
  const parsed = memberDocSchema.safeParse(snap.data())
  if (!parsed.success) {
    warn('member', snap, parsed.error)
    return null
  }
  return { uid: snap.id, ...parsed.data }
}

export function toEvent(snap: Snap): SpendingEvent | null {
  const parsed = eventDocSchema.safeParse(snap.data({ serverTimestamps: 'estimate' }))
  if (!parsed.success) {
    warn('event', snap, parsed.error)
    return null
  }
  const d = parsed.data
  return { id: snap.id, name: d.name, closed: d.closed ?? false, archived: d.archived ?? false, createdBy: d.createdBy, createdAt: d.createdAt?.toDate() ?? null }
}

export function toRecurring(snap: Snap): Recurring | null {
  const parsed = recurringDocSchema.safeParse(snap.data({ serverTimestamps: 'estimate' }))
  if (!parsed.success) {
    warn('recurring', snap, parsed.error)
    return null
  }
  const d = parsed.data
  const frequency =
    d.frequency.type === 'specificMonths'
      ? { type: d.frequency.type, dayOfMonth: d.frequency.dayOfMonth, months: [...(d.frequency.months ?? [])].sort((a, b) => a - b) }
      : { type: d.frequency.type, dayOfMonth: d.frequency.dayOfMonth }
  return {
    id: snap.id,
    title: d.title,
    amountCents: d.amountCents,
    amountType: d.amountType,
    categoryId: d.categoryId,
    subcategoryId: d.subcategoryId,
    note: d.note,
    frequency,
    startDate: d.startDate,
    endDate: d.endDate,
    active: d.active,
    generatedThrough: d.generatedThrough,
    carId: d.carId ?? null,
    createdBy: d.createdBy,
    createdAt: d.createdAt?.toDate() ?? null,
    updatedBy: d.updatedBy,
    updatedAt: d.updatedAt?.toDate() ?? null,
    pendingSync: snap.metadata.hasPendingWrites,
  }
}

export function toShortcut(snap: Snap): Shortcut | null {
  const parsed = shortcutDocSchema.safeParse(snap.data({ serverTimestamps: 'estimate' }))
  if (!parsed.success) {
    warn('shortcut', snap, parsed.error)
    return null
  }
  const d = parsed.data
  return {
    id: snap.id,
    title: d.title,
    amountCents: d.amountCents,
    categoryId: d.categoryId,
    subcategoryId: d.subcategoryId,
    note: d.note,
    icon: d.icon ?? null,
    order: d.order,
    createdBy: d.createdBy,
  }
}

export function toBalances(snap: Snap): YearEndBalances | null {
  const parsed = balancesDocSchema.safeParse(snap.data({ serverTimestamps: 'estimate' }))
  // The document id is the year: a mismatch means a malformed document.
  if (!parsed.success || String(parsed.data.year) !== snap.id) {
    warn('balances', snap, parsed.success ? 'year does not match the id' : parsed.error)
    return null
  }
  const d = parsed.data
  return {
    year: d.year,
    accounts: d.accounts,
    createdBy: d.createdBy,
    updatedBy: d.updatedBy,
    updatedAt: d.updatedAt?.toDate() ?? null,
  }
}
