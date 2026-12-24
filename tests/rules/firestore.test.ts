import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { buildSeedDocs } from '../../src/data/seed.ts'
import { createEnv, ANNA, member, MINA, STRANGER, unverified, MARCO } from './setup.ts'

const CASA = 'households/casa'
const AMICI = 'households/amici'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await createEnv()
})

afterAll(async () => {
  await env.cleanup()
})

beforeEach(async () => {
  await env.clearFirestore()
})

// Seeds data bypassing the rules.
async function seed(path: string, data: Record<string, unknown>) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore() as unknown as Firestore, path), data)
  })
}

function db(ctx: ReturnType<RulesTestEnvironment['authenticatedContext']>): Firestore {
  return ctx.firestore() as unknown as Firestore
}

function newExpense(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    title: 'Enel',
    amountCents: 4250,
    date: '2026-09-12',
    categoryId: 'casa',
    subcategoryId: 'bollette',
    note: '',
    receipt: null,
    receiptPending: false,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
    ...overrides,
  }
}

function newCategory(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    name: 'Alimentari',
    parentId: null,
    icon: 'ShoppingCart',
    color: 'seagrass',
    order: 2,
    isSystem: false,
    animationKey: null,
    budgetMonthlyCents: 60000,
    alertThresholds: [80, 100],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
    ...overrides,
  }
}

function newRecurring(uid: string, overrides: Record<string, unknown> = {}) {
  return {
    title: 'Mutuo',
    amountCents: 65000,
    amountType: 'fixed',
    categoryId: 'casa',
    subcategoryId: 'mutuo',
    note: '',
    frequency: { type: 'monthly', dayOfMonth: 5 },
    startDate: '2026-01-05',
    endDate: null,
    active: true,
    generatedThrough: '2026-09-05',
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
    ...overrides,
  }
}

describe('access control', () => {
  it('denies unauthenticated users', async () => {
    const anon = env.unauthenticatedContext().firestore() as unknown as Firestore
    await assertFails(getDoc(doc(anon, CASA)))
    await assertFails(getDoc(doc(anon, `${CASA}/expenses/x`)))
  })

  it('denies a verified Google account that is not in the allowlist', async () => {
    const stranger = db(member(env, STRANGER))
    await assertFails(getDoc(doc(stranger, CASA)))
    await assertFails(getDoc(doc(stranger, `${CASA}/expenses/x`)))
    await assertFails(setDoc(doc(stranger, `${CASA}/expenses/x`), newExpense(STRANGER.uid)))
  })

  it('denies an allowlisted email that is not verified', async () => {
    const fake = db(unverified(env, ANNA))
    await assertFails(getDoc(doc(fake, CASA)))
    await assertFails(setDoc(doc(fake, `${CASA}/expenses/x`), newExpense(ANNA.uid)))
  })

  it('lets both members read and write the house', async () => {
    const anna = db(member(env, ANNA))
    const marco = db(member(env, MARCO))
    await assertSucceeds(setDoc(doc(anna, CASA), { name: 'Casa', currency: 'EUR', createdAt: serverTimestamp() }))
    await assertSucceeds(getDoc(doc(marco, CASA)))
    await assertSucceeds(setDoc(doc(marco, `${CASA}/expenses/e1`), newExpense(MARCO.uid)))
    await assertSucceeds(getDoc(doc(anna, `${CASA}/expenses/e1`)))
  })

  it('denies everything outside households/casa', async () => {
    const anna = db(member(env, ANNA))
    await assertFails(getDoc(doc(anna, 'households/altra')))
    await assertFails(setDoc(doc(anna, 'households/altra/expenses/e1'), newExpense(ANNA.uid)))
    await assertFails(setDoc(doc(anna, 'other/x'), { a: 1 }))
  })

  it('keeps the two houses apart', async () => {
    const anna = db(member(env, ANNA))
    const mina = db(member(env, MINA))
    await seed(CASA, { name: 'Casa', currency: 'EUR', createdAt: Timestamp.now() })
    await seed(`${CASA}/expenses/e1`, { ...newExpense(ANNA.uid), createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    await seed(`${CASA}/members/${ANNA.uid}`, { email: ANNA.email })
    await seed(`${CASA}/meta/reports`, { folderUrl: 'x' })

    // The second house works on its own...
    await assertSucceeds(setDoc(doc(mina, AMICI), { name: 'Casa', currency: 'EUR', createdAt: serverTimestamp() }))
    await assertSucceeds(setDoc(doc(mina, `${AMICI}/expenses/m1`), newExpense(MINA.uid)))
    await assertSucceeds(getDoc(doc(mina, `${AMICI}/expenses/m1`)))

    // ...but can't read or touch the first one,
    for (const path of [CASA, `${CASA}/expenses/e1`, `${CASA}/members/${ANNA.uid}`, `${CASA}/meta/reports`]) {
      await assertFails(getDoc(doc(mina, path)))
    }
    await assertFails(setDoc(doc(mina, `${CASA}/expenses/m2`), newExpense(MINA.uid)))
    await assertFails(updateDoc(doc(mina, `${CASA}/expenses/e1`), { note: 'x' }))
    await assertFails(deleteDoc(doc(mina, `${CASA}/expenses/e1`)))
    await assertFails(setDoc(doc(mina, `${CASA}/members/${MINA.uid}`), { email: MINA.email }))

    // and the other way round.
    await assertFails(getDoc(doc(anna, AMICI)))
    await assertFails(getDoc(doc(anna, `${AMICI}/expenses/m1`)))
    await assertFails(setDoc(doc(anna, `${AMICI}/expenses/f1`), newExpense(ANNA.uid)))
    await assertFails(deleteDoc(doc(anna, `${AMICI}/expenses/m1`)))
  })

  it("doesn't let a house claim the other house's members or receipts", async () => {
    const mina = db(member(env, MINA))
    await seed(`${CASA}/members/${ANNA.uid}`, { email: ANNA.email })
    // createdBy may name only a member of the same house.
    await assertFails(setDoc(doc(mina, `${AMICI}/expenses/m1`), newExpense(ANNA.uid)))
    const receipt = {
      path: 'households/casa/receipts/e1/abc.webp',
      width: 10,
      height: 10,
      sizeBytes: 1000,
      uploadedAt: Timestamp.now(),
    }
    await assertFails(setDoc(doc(mina, `${AMICI}/expenses/m2`), newExpense(MINA.uid, { receipt })))
    await assertSucceeds(
      setDoc(
        doc(mina, `${AMICI}/expenses/m3`),
        newExpense(MINA.uid, { receipt: { ...receipt, path: 'households/amici/receipts/m3/abc.webp' } }),
      ),
    )
  })
})

describe('household', () => {
  it('rejects a currency other than EUR', async () => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, CASA), { name: 'Casa', currency: 'USD', createdAt: serverTimestamp() }))
  })

  it('cannot be deleted', async () => {
    await seed(CASA, { name: 'Casa', currency: 'EUR', createdAt: Timestamp.now() })
    await assertFails(deleteDoc(doc(db(member(env, ANNA)), CASA)))
  })
})

describe('members', () => {
  const profile = (email: string) => ({
    email,
    displayName: 'Anna',
    avatarColor: 'cerulean',
    easterEggFound: false,
    createdAt: serverTimestamp(),
  })

  it('lets a member create their own profile', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/members/${ANNA.uid}`), profile(ANNA.email)))
  })

  it("denies writing someone else's profile", async () => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/members/${MARCO.uid}`), profile(MARCO.email)))
  })

  it('lets a member rename themselves and change color', async () => {
    const anna = db(member(env, ANNA))
    await setDoc(doc(anna, `${CASA}/members/${ANNA.uid}`), profile(ANNA.email))
    await assertSucceeds(
      updateDoc(doc(anna, `${CASA}/members/${ANNA.uid}`), { displayName: 'Nina', avatarColor: 'peach' }),
    )
    await assertFails(updateDoc(doc(anna, `${CASA}/members/${ANNA.uid}`), { displayName: '' }))
  })

  it('denies an email that does not match the token', async () => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/members/${ANNA.uid}`), profile(MARCO.email)))
  })
})

describe('expenses', () => {
  it('accepts a valid expense', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/expenses/e1`), newExpense(ANNA.uid)))
  })

  it('accepts an empty title and a missing subcategory', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(
      setDoc(doc(anna, `${CASA}/expenses/e1`), newExpense(ANNA.uid, { title: '', subcategoryId: null })),
    )
  })

  it('accepts a valid receipt', async () => {
    const anna = db(member(env, ANNA))
    const receipt = {
      path: 'households/casa/receipts/e1/abc.webp',
      width: 1200,
      height: 1600,
      sizeBytes: 250_000,
      uploadedAt: Timestamp.now(),
    }
    await assertSucceeds(setDoc(doc(anna, `${CASA}/expenses/e1`), newExpense(ANNA.uid, { receipt })))
  })

  it.each([
    ['decimal amount', { amountCents: 42.5 }],
    ['zero amount', { amountCents: 0 }],
    ['negative amount', { amountCents: -100 }],
    ['amount as string', { amountCents: '4250' }],
    ['bad date format', { date: '12/09/2026' }],
    ['impossible month', { date: '2026-13-01' }],
    ['title too long', { title: 'x'.repeat(41) }],
    ['category missing', { categoryId: '' }],
    ['category as number', { categoryId: 3 }],
    ['unknown status', { status: 'maybe' }],
    ['pending without recurring', { status: 'pending' }],
    ['spoofed author', { createdBy: 'someone-else' }],
    ['client-side timestamp', { createdAt: Timestamp.now() }],
    ['extra field', { hacked: true }],
    [
      'receipt too big',
      {
        receipt: {
          path: 'households/casa/receipts/e1/a.jpg',
          width: 10,
          height: 10,
          sizeBytes: 3 * 1024 * 1024,
          uploadedAt: Timestamp.now(),
        },
      },
    ],
  ])('rejects %s', async (_label, overrides) => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/e1`), newExpense(ANNA.uid, overrides)))
  })

  it('rejects a missing required field', async () => {
    const anna = db(member(env, ANNA))
    const { note: _note, ...withoutNote } = newExpense(ANNA.uid)
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/e1`), withoutNote))
  })

  it('accepts a pending recurring occurrence', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(
      setDoc(
        doc(anna, `${CASA}/expenses/rec_r1_20260905`),
        newExpense(ANNA.uid, { status: 'pending', recurringId: 'r1', dueDate: '2026-09-05' }),
      ),
    )
  })

  it('requires the deterministic id for a recurring occurrence', async () => {
    const anna = db(member(env, ANNA))
    const occurrence = newExpense(ANNA.uid, { status: 'pending', recurringId: 'r1', dueDate: '2026-09-05' })
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/random-id`), occurrence))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/rec_r1_20260906`), occurrence))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/rec_r2_20260905`), occurrence))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/rec_r1_20260905`), { ...occurrence, dueDate: null }))
  })

  it('confirms, postpones and skips an occurrence', async () => {
    await seed(`${CASA}/expenses/rec_r1_20260905`, {
      ...newExpense(ANNA.uid, { status: 'pending', recurringId: 'r1', dueDate: '2026-09-05' }),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/expenses/rec_r1_20260905`)
    const stamps = { updatedBy: MARCO.uid, updatedAt: serverTimestamp() }
    await assertSucceeds(updateDoc(ref, { postponedTo: '2026-09-12', ...stamps }))
    await assertFails(updateDoc(ref, { postponedTo: '12/09/2026', ...stamps }))
    await assertSucceeds(updateDoc(ref, { status: 'skipped', ...stamps }))
    await assertSucceeds(updateDoc(ref, { status: 'confirmed', amountCents: 5120, postponedTo: null, ...stamps }))
    // Detaching it from its recurring expense while pending is not allowed.
    await assertFails(updateDoc(ref, { status: 'pending', recurringId: null, ...stamps }))
  })

  it('lets the other member edit and delete, keeping the original author', async () => {
    await seed(`${CASA}/expenses/e1`, {
      ...newExpense(ANNA.uid),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/expenses/e1`)
    await assertSucceeds(updateDoc(ref, { amountCents: 5000, updatedBy: MARCO.uid, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { createdBy: MARCO.uid, updatedBy: MARCO.uid, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(ref, { amountCents: 6000, updatedBy: ANNA.uid, updatedAt: serverTimestamp() }))
    await assertSucceeds(deleteDoc(ref))
  })

  it('accepts an optional event, and moves older expenses in and out of one', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/expenses/withEvent`), newExpense(ANNA.uid, { eventId: 'puglia' })))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/expenses/noEvent`), newExpense(ANNA.uid, { eventId: null })))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/badEvent`), newExpense(ANNA.uid, { eventId: 42 })))
    // An expense written before events existed has no eventId at all.
    await seed(`${CASA}/expenses/old`, {
      ...newExpense(ANNA.uid),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    const ref = doc(anna, `${CASA}/expenses/old`)
    await assertSucceeds(updateDoc(ref, { eventId: 'puglia', updatedBy: ANNA.uid, updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(ref, { eventId: null, updatedBy: ANNA.uid, updatedAt: serverTimestamp() }))
  })

  it('lets a restore keep the other member as author, but only a real member', async () => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/restored`), newExpense(MARCO.uid, { updatedBy: ANNA.uid })))
    await seed(`${CASA}/members/${MARCO.uid}`, {
      email: MARCO.email,
      displayName: 'Marco',
      avatarColor: 'coral',
      easterEggFound: false,
      createdAt: Timestamp.now(),
    })
    await assertSucceeds(setDoc(doc(anna, `${CASA}/expenses/restored`), newExpense(MARCO.uid, { updatedBy: ANNA.uid })))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/stranger`), newExpense('stranger-uid', { updatedBy: ANNA.uid })))
  })

  it('accepts the optional 730 flag and warranty date', async () => {
    const anna = db(member(env, ANNA))
    const ok = { deductible: true, warrantyUntil: '2028-09-29' }
    await assertSucceeds(setDoc(doc(anna, `${CASA}/expenses/tax`), newExpense(ANNA.uid, ok)))
    await assertSucceeds(
      setDoc(doc(anna, `${CASA}/expenses/undecided`), newExpense(ANNA.uid, { deductible: null, warrantyUntil: null })),
    )
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/badTax`), newExpense(ANNA.uid, { deductible: 'sì' })))
    await assertFails(
      setDoc(doc(anna, `${CASA}/expenses/badWarranty`), newExpense(ANNA.uid, { warrantyUntil: '29/09/2028' })),
    )
  })
})

describe('bank import', () => {
  it('accepts an import fingerprint on expenses', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(
      setDoc(doc(anna, `${CASA}/expenses/imp`), newExpense(ANNA.uid, { importRef: 'bancaetica:2026-09-24:5400:abc' })),
    )
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/bad`), newExpense(ANNA.uid, { importRef: '' })))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/bad2`), newExpense(ANNA.uid, { importRef: 42 })))
  })

  it('lets members keep the categories learned for shops', async () => {
    const anna = db(member(env, ANNA))
    const rule = (overrides: Record<string, unknown> = {}) => ({
      key: 'conad',
      categoryId: 'spesa',
      subcategoryId: 'spesa-super',
      title: 'Conad',
      updatedBy: ANNA.uid,
      updatedAt: serverTimestamp(),
      ...overrides,
    })
    await assertSucceeds(setDoc(doc(anna, `${CASA}/importRules/conad`), rule()))
    await assertSucceeds(getDoc(doc(anna, `${CASA}/importRules/conad`)))
    await assertFails(setDoc(doc(anna, `${CASA}/importRules/x`), rule({ updatedBy: MARCO.uid })))
    await assertFails(setDoc(doc(anna, `${CASA}/importRules/y`), rule({ extra: true })))
    await assertFails(getDoc(doc(db(member(env, STRANGER)), `${CASA}/importRules/conad`)))
  })

  it('keeps a record of each import, to undo it', async () => {
    const anna = db(member(env, ANNA))
    const record = (overrides: Record<string, unknown> = {}) => ({
      createdBy: ANNA.uid,
      createdAt: serverTimestamp(),
      files: ['conto.csv', 'paypal.csv'],
      count: 2,
      totalCents: 3100,
      changes: [{ kind: 'expense', id: 'rec_x_20260910', before: { status: 'pending', amountCents: 8000 } }],
      ...overrides,
    })
    await assertSucceeds(setDoc(doc(anna, `${CASA}/importBatches/b1`), record()))
    await assertSucceeds(getDoc(doc(anna, `${CASA}/importBatches/b1`)))
    await assertSucceeds(
      setDoc(doc(anna, `${CASA}/expenses/imp2`), newExpense(ANNA.uid, { importRef: 'ca:1', importBatchId: 'b1' })),
    )
    // Written once by who imports; never changed; either member can delete it (undo).
    await assertFails(setDoc(doc(anna, `${CASA}/importBatches/b2`), record({ createdBy: MARCO.uid })))
    await assertFails(setDoc(doc(anna, `${CASA}/importBatches/b3`), record({ count: -1 })))
    await assertFails(setDoc(doc(anna, `${CASA}/importBatches/b4`), record({ extra: 1 })))
    await assertFails(updateDoc(doc(anna, `${CASA}/importBatches/b1`), { count: 3 }))
    await assertFails(getDoc(doc(db(member(env, STRANGER)), `${CASA}/importBatches/b1`)))
    await assertSucceeds(deleteDoc(doc(db(member(env, MARCO)), `${CASA}/importBatches/b1`)))
  })
})

describe('events', () => {
  function newEvent(uid: string, overrides: Record<string, unknown> = {}) {
    return {
      name: 'Vacanza Puglia 2026',
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
      ...overrides,
    }
  }

  it('lets a member create, rename and delete an event', async () => {
    const anna = db(member(env, ANNA))
    const ref = doc(anna, `${CASA}/events/puglia`)
    await assertSucceeds(setDoc(ref, newEvent(ANNA.uid)))
    const marco = db(member(env, MARCO))
    const valeRef = doc(marco, `${CASA}/events/puglia`)
    await assertSucceeds(updateDoc(valeRef, { name: 'Puglia', updatedBy: MARCO.uid, updatedAt: serverTimestamp() }))
    await assertSucceeds(updateDoc(valeRef, { closed: true, updatedBy: MARCO.uid, updatedAt: serverTimestamp() }))
    await assertFails(updateDoc(valeRef, { closed: 'sì', updatedBy: MARCO.uid, updatedAt: serverTimestamp() }))
    await assertSucceeds(deleteDoc(valeRef))
  })

  it('archives an event only when closed', async () => {
    const anna = db(member(env, ANNA))
    const ref = doc(anna, `${CASA}/events/mare`)
    const stamps = () => ({ updatedBy: ANNA.uid, updatedAt: serverTimestamp() })
    await assertSucceeds(setDoc(ref, newEvent(ANNA.uid)))
    await assertFails(updateDoc(ref, { archived: true, ...stamps() }))
    await assertSucceeds(updateDoc(ref, { archived: true, closed: true, ...stamps() }))
    await assertFails(updateDoc(ref, { closed: false, ...stamps() }))
    await assertSucceeds(updateDoc(ref, { closed: false, archived: false, ...stamps() }))
    await assertFails(updateDoc(ref, { archived: 'sì', closed: true, ...stamps() }))
  })

  it('rejects an empty or too long name, extra fields and a fake author', async () => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/events/a`), newEvent(ANNA.uid, { name: '' })))
    await assertFails(setDoc(doc(anna, `${CASA}/events/b`), newEvent(ANNA.uid, { name: 'x'.repeat(41) })))
    await assertFails(setDoc(doc(anna, `${CASA}/events/c`), newEvent(ANNA.uid, { budget: 100 })))
    await assertFails(setDoc(doc(anna, `${CASA}/events/d`), newEvent(MARCO.uid)))
  })

  it('denies strangers', async () => {
    await seed(`${CASA}/events/puglia`, {
      ...newEvent(ANNA.uid),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    const stranger = db(member(env, STRANGER))
    await assertFails(getDoc(doc(stranger, `${CASA}/events/puglia`)))
  })
})

describe('shortcuts', () => {
  function newShortcut(uid: string, overrides: Record<string, unknown> = {}) {
    return {
      title: 'Caffè',
      amountCents: 120,
      categoryId: 'cibo',
      subcategoryId: 'bar',
      note: '',
      order: 0,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
      ...overrides,
    }
  }

  it('lets a member create, reorder, edit and delete a shortcut', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/shortcuts/caffe`), newShortcut(ANNA.uid)))
    await assertSucceeds(
      setDoc(doc(anna, `${CASA}/shortcuts/benzina`), newShortcut(ANNA.uid, { title: 'Benzina', amountCents: null })),
    )
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/shortcuts/caffe`)
    const stamps = () => ({ updatedBy: MARCO.uid, updatedAt: serverTimestamp() })
    await assertSucceeds(updateDoc(ref, { order: 3, ...stamps() }))
    await assertSucceeds(updateDoc(ref, { amountCents: 130, note: 'al banco', ...stamps() }))
    // Its own icon (came later: optional).
    await assertSucceeds(updateDoc(ref, { icon: 'Coffee', ...stamps() }))
    await assertSucceeds(updateDoc(ref, { icon: null, ...stamps() }))
    await assertFails(updateDoc(ref, { icon: '', ...stamps() }))
    await assertFails(updateDoc(ref, { icon: 3, ...stamps() }))
    await assertFails(updateDoc(ref, { createdBy: MARCO.uid, ...stamps() }))
    await assertFails(updateDoc(ref, { order: 4 }))
    await assertSucceeds(deleteDoc(ref))
  })

  it('rejects a bad title, amount or order, extra fields and a fake author', async () => {
    const anna = db(member(env, ANNA))
    const bad = (id: string, overrides: Record<string, unknown>) =>
      assertFails(setDoc(doc(anna, `${CASA}/shortcuts/${id}`), newShortcut(ANNA.uid, overrides)))
    await bad('a', { title: '' })
    await bad('b', { title: 'x'.repeat(41) })
    await bad('c', { amountCents: 0 })
    await bad('d', { amountCents: 1.5 })
    await bad('e', { order: -1 })
    await bad('f', { eventId: 'puglia' })
    await bad('g', { categoryId: '' })
    await assertFails(setDoc(doc(anna, `${CASA}/shortcuts/h`), newShortcut(MARCO.uid)))
  })

  it('denies strangers', async () => {
    await seed(`${CASA}/shortcuts/caffe`, { ...newShortcut(ANNA.uid), createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const stranger = db(member(env, STRANGER))
    await assertFails(getDoc(doc(stranger, `${CASA}/shortcuts/caffe`)))
    await assertFails(setDoc(doc(stranger, `${CASA}/shortcuts/x`), newShortcut(STRANGER.uid)))
  })
})

describe('balances', () => {
  function newBalances(uid: string, overrides: Record<string, unknown> = {}) {
    return {
      year: 2026,
      accounts: [
        { name: 'Conto', amountCents: 1800000 },
        { name: 'Carta di credito', amountCents: -35050 },
      ],
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedBy: uid,
      updatedAt: serverTimestamp(),
      ...overrides,
    }
  }

  it('lets a member write the year-end balances, the other edit and delete them', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/balances/2026`), newBalances(ANNA.uid)))
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/balances/2026`)
    const stamps = () => ({ updatedBy: MARCO.uid, updatedAt: serverTimestamp() })
    await assertSucceeds(updateDoc(ref, { accounts: [{ name: 'Conto', amountCents: 0 }], ...stamps() }))
    await assertFails(updateDoc(ref, { year: 2027, ...stamps() }))
    await assertFails(updateDoc(ref, { accounts: [], ...stamps() }))
    await assertFails(updateDoc(ref, { accounts: [{ name: 'Conto', amountCents: 1 }] }))
    await assertSucceeds(getDoc(ref))
    await assertSucceeds(deleteDoc(ref))
  })

  it('rejects a year that is not the id, a bad list, extra fields and a fake author', async () => {
    const anna = db(member(env, ANNA))
    const bad = (id: string, overrides: Record<string, unknown>) =>
      assertFails(setDoc(doc(anna, `${CASA}/balances/${id}`), newBalances(ANNA.uid, overrides)))
    await bad('2027', {})
    await bad('2026', { year: '2026' })
    await bad('1999', { year: 1999 })
    await bad('2026', { accounts: 'tanti' })
    await bad('2026', { accounts: Array.from({ length: 31 }, (_, i) => ({ name: `Conto ${i}`, amountCents: 1 })) })
    await bad('2026', { total: 1765000 })
    await assertFails(setDoc(doc(anna, `${CASA}/balances/2026`), newBalances(MARCO.uid)))
  })

  it('denies strangers', async () => {
    await seed(`${CASA}/balances/2026`, { ...newBalances(ANNA.uid), createdAt: Timestamp.now(), updatedAt: Timestamp.now() })
    const stranger = db(member(env, STRANGER))
    await assertFails(getDoc(doc(stranger, `${CASA}/balances/2026`)))
    await assertFails(setDoc(doc(stranger, `${CASA}/balances/2027`), newBalances(STRANGER.uid, { year: 2027 })))
  })
})

describe('settings/backup', () => {
  const settings = (uid: string, overrides: Record<string, unknown> = {}) => ({
    drive: true,
    reminderDays: 30,
    reminderSince: serverTimestamp(),
    lastManualAt: null,
    updatedBy: uid,
    updatedAt: serverTimestamp(),
    ...overrides,
  })

  it('lets both members choose, each changing only a part', async () => {
    const anna = doc(db(member(env, ANNA)), `${CASA}/settings/backup`)
    await assertSucceeds(setDoc(anna, settings(ANNA.uid)))
    const marco = doc(db(member(env, MARCO)), `${CASA}/settings/backup`)
    const stamps = { updatedBy: MARCO.uid, updatedAt: serverTimestamp() }
    await assertSucceeds(setDoc(marco, { lastManualAt: serverTimestamp(), ...stamps }, { merge: true }))
    await assertSucceeds(setDoc(marco, { reminderDays: null, reminderSince: null, ...stamps }, { merge: true }))
    await assertSucceeds(getDoc(anna))
    await assertFails(deleteDoc(marco))
  })

  it('rejects odd values, other documents and strangers', async () => {
    const anna = db(member(env, ANNA))
    const bad = (overrides: Record<string, unknown>) =>
      assertFails(setDoc(doc(anna, `${CASA}/settings/backup`), settings(ANNA.uid, overrides)))
    await bad({ drive: 'sì' })
    await bad({ reminderDays: 0 })
    await bad({ reminderDays: 366 })
    await bad({ reminderDays: 1.5 })
    await bad({ lastManualAt: Timestamp.fromMillis(Date.now() + 86_400_000) })
    await bad({ updatedBy: MARCO.uid })
    await bad({ other: 1 })
    await assertFails(setDoc(doc(anna, `${CASA}/settings/altro`), settings(ANNA.uid)))
    const stranger = db(member(env, STRANGER))
    await assertFails(getDoc(doc(stranger, `${CASA}/settings/backup`)))
    await assertFails(setDoc(doc(stranger, `${CASA}/settings/backup`), settings(STRANGER.uid)))
  })
})

describe('categories', () => {
  it('accepts the initial seed written by the app in one batch', async () => {
    const anna = db(member(env, ANNA))
    const batch = writeBatch(anna)
    for (const { id, data } of buildSeedDocs(ANNA.uid, serverTimestamp())) {
      batch.set(doc(anna, `${CASA}/categories/${id}`), data)
    }
    await assertSucceeds(batch.commit())
  })

  it('accepts a main category with budget and a subcategory', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/categories/alimentari`), newCategory(ANNA.uid)))
    await assertSucceeds(
      setDoc(
        doc(anna, `${CASA}/categories/supermercato`),
        newCategory(ANNA.uid, {
          name: 'Supermercato',
          parentId: 'alimentari',
          budgetMonthlyCents: null,
          alertThresholds: null,
        }),
      ),
    )
  })

  it('lets members set budget, thresholds and order', async () => {
    const stamp = { createdAt: Timestamp.now(), updatedAt: Timestamp.now() }
    await seed(`${CASA}/categories/alimentari`, { ...newCategory(ANNA.uid, { budgetMonthlyCents: null }), ...stamp })
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/categories/alimentari`)
    const stamps = () => ({ updatedBy: MARCO.uid, updatedAt: serverTimestamp() })
    await assertSucceeds(updateDoc(ref, { budgetMonthlyCents: 45000, alertThresholds: [50, 80, 100], ...stamps() }))
    await assertSucceeds(updateDoc(ref, { order: 3, ...stamps() }))
    await assertSucceeds(updateDoc(ref, { budgetMonthlyCents: null, ...stamps() }))
    await assertFails(updateDoc(ref, { budgetMonthlyCents: 12.5, ...stamps() }))
    await assertFails(updateDoc(ref, { alertThresholds: Array.from({ length: 11 }, (_, i) => i + 1), ...stamps() }))
  })

  it('lets a subcategory move under another main category', async () => {
    const stamp = { createdAt: Timestamp.now(), updatedAt: Timestamp.now() }
    const sub = { parentId: 'svago', budgetMonthlyCents: null, alertThresholds: null, name: 'Cinema' }
    await seed(`${CASA}/categories/cinema`, { ...newCategory(ANNA.uid, sub), ...stamp })
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/categories/cinema`)
    const stamps = () => ({ updatedBy: MARCO.uid, updatedAt: serverTimestamp() })
    await assertSucceeds(updateDoc(ref, { parentId: 'uscite', color: 'coral', order: 5, ...stamps() }))
    // Never under itself, and a subcategory has no budget.
    await assertFails(updateDoc(ref, { parentId: 'cinema', ...stamps() }))
    await assertFails(updateDoc(ref, { budgetMonthlyCents: 5000, ...stamps() }))
  })

  it('lets a category choose 730, warranty or nothing', async () => {
    const stamp = { createdAt: Timestamp.now(), updatedAt: Timestamp.now() }
    await seed(`${CASA}/categories/lavori`, { ...newCategory(ANNA.uid), ...stamp })
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/categories/lavori`)
    const stamps = () => ({ updatedBy: MARCO.uid, updatedAt: serverTimestamp() })
    for (const special of ['deductible', 'warranty', 'none', null]) {
      await assertSucceeds(updateDoc(ref, { special, ...stamps() }))
    }
    await assertFails(updateDoc(ref, { special: 'bonus', ...stamps() }))
  })

  it('lets a category stay out of totals', async () => {
    const stamp = { createdAt: Timestamp.now(), updatedAt: Timestamp.now() }
    await seed(`${CASA}/categories/polizza`, { ...newCategory(ANNA.uid), ...stamp })
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/categories/polizza`)
    const stamps = () => ({ updatedBy: MARCO.uid, updatedAt: serverTimestamp() })
    await assertSucceeds(updateDoc(ref, { outOfTotals: true, ...stamps() }))
    await assertSucceeds(updateDoc(ref, { outOfTotals: false, ...stamps() }))
    await assertFails(updateDoc(ref, { outOfTotals: 'yes', ...stamps() }))
  })

  it('accepts a category deletion that moves its expenses to "Generali" in one batch', async () => {
    const stamp = { createdAt: Timestamp.now(), updatedAt: Timestamp.now() }
    await seed(`${CASA}/categories/alimentari`, { ...newCategory(ANNA.uid), ...stamp })
    await seed(`${CASA}/categories/supermercato`, {
      ...newCategory(ANNA.uid, {
        name: 'Supermercato',
        parentId: 'alimentari',
        budgetMonthlyCents: null,
        alertThresholds: null,
      }),
      ...stamp,
    })
    await seed(`${CASA}/expenses/e1`, {
      ...newExpense(MARCO.uid, { categoryId: 'alimentari', subcategoryId: 'supermercato' }),
      ...stamp,
    })
    const anna = db(member(env, ANNA))
    const batch = writeBatch(anna)
    batch.update(doc(anna, `${CASA}/expenses/e1`), {
      categoryId: 'generali',
      subcategoryId: null,
      updatedBy: ANNA.uid,
      updatedAt: serverTimestamp(),
    })
    batch.delete(doc(anna, `${CASA}/categories/supermercato`))
    batch.delete(doc(anna, `${CASA}/categories/alimentari`))
    await assertSucceeds(batch.commit())
  })

  it('rejects a budget on a subcategory', async () => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/categories/sub`), newCategory(ANNA.uid, { parentId: 'alimentari' })))
  })

  it('allows the system flag only on "generali"', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(
      setDoc(doc(anna, `${CASA}/categories/generali`), newCategory(ANNA.uid, { name: 'Generali', isSystem: true })),
    )
    await assertFails(setDoc(doc(anna, `${CASA}/categories/altro`), newCategory(ANNA.uid, { isSystem: true })))
  })

  it('rejects "generali" without the system flag', async () => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/categories/generali`), newCategory(ANNA.uid, { name: 'Generali' })))
  })

  it('never deletes "Generali" but deletes other categories', async () => {
    const stamp = { createdAt: Timestamp.now(), updatedAt: Timestamp.now() }
    await seed(`${CASA}/categories/generali`, {
      ...newCategory(ANNA.uid, { name: 'Generali', isSystem: true }),
      ...stamp,
    })
    await seed(`${CASA}/categories/alimentari`, { ...newCategory(ANNA.uid), ...stamp })
    const marco = db(member(env, MARCO))
    await assertFails(deleteDoc(doc(marco, `${CASA}/categories/generali`)))
    await assertSucceeds(deleteDoc(doc(marco, `${CASA}/categories/alimentari`)))
  })

  it('does not let anyone remove the system flag', async () => {
    await seed(`${CASA}/categories/generali`, {
      ...newCategory(ANNA.uid, { name: 'Generali', isSystem: true }),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    const anna = db(member(env, ANNA))
    await assertFails(
      updateDoc(doc(anna, `${CASA}/categories/generali`), {
        isSystem: false,
        updatedBy: ANNA.uid,
        updatedAt: serverTimestamp(),
      }),
    )
  })
})

describe('recurring', () => {
  it('accepts a valid recurring expense', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/recurring/r1`), newRecurring(ANNA.uid)))
    await assertSucceeds(
      setDoc(
        doc(anna, `${CASA}/recurring/r2`),
        newRecurring(ANNA.uid, {
          amountType: 'variable',
          frequency: { type: 'specificMonths', months: [1, 3, 5, 7, 9, 11], dayOfMonth: 31 },
        }),
      ),
    )
  })

  it.each([
    ['unknown frequency', { frequency: { type: 'weekly', dayOfMonth: 1 } }],
    ['day of month 32', { frequency: { type: 'monthly', dayOfMonth: 32 } }],
    ['specific months without months', { frequency: { type: 'specificMonths', dayOfMonth: 1 } }],
    ['unknown amount type', { amountType: 'maybe' }],
    ['empty title', { title: '' }],
    ['month 13', { frequency: { type: 'specificMonths', dayOfMonth: 1, months: [1, 13] } }],
    ['month as text', { frequency: { type: 'specificMonths', dayOfMonth: 1, months: ['1'] } }],
    ['end before start', { endDate: '2026-01-04' }],
    ['spoofed author', { createdBy: 'someone-else' }],
  ])('rejects %s', async (_label, overrides) => {
    const anna = db(member(env, ANNA))
    await assertFails(setDoc(doc(anna, `${CASA}/recurring/r1`), newRecurring(ANNA.uid, overrides)))
  })

  it('lets the generator move generatedThrough forward without audit stamps', async () => {
    await seed(`${CASA}/recurring/r1`, {
      ...newRecurring(ANNA.uid),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    const marco = db(member(env, MARCO))
    const ref = doc(marco, `${CASA}/recurring/r1`)
    await assertSucceeds(updateDoc(ref, { generatedThrough: '2026-10-05' }))
    // Never backwards, and nothing else without stamps.
    await assertFails(updateDoc(ref, { generatedThrough: '2026-09-01' }))
    await assertFails(updateDoc(ref, { generatedThrough: '2026-11-05', amountCents: 1 }))
    await assertFails(updateDoc(ref, { active: false }))
    await assertSucceeds(updateDoc(ref, { active: false, updatedBy: MARCO.uid, updatedAt: serverTimestamp() }))
    await assertFails(getDoc(doc(db(member(env, STRANGER)), `${CASA}/recurring/r1`)))
  })

  it('creates occurrences in a transaction with the recurring update', async () => {
    await seed(`${CASA}/recurring/r1`, {
      ...newRecurring(ANNA.uid),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    const anna = db(member(env, ANNA))
    await assertSucceeds(
      runTransaction(anna, async (tx) => {
        const occurrence = doc(anna, `${CASA}/expenses/rec_r1_20261005`)
        await tx.get(doc(anna, `${CASA}/recurring/r1`))
        await tx.get(occurrence)
        tx.set(occurrence, newExpense(ANNA.uid, { recurringId: 'r1', dueDate: '2026-10-05', date: '2026-10-05' }))
        tx.update(doc(anna, `${CASA}/recurring/r1`), { generatedThrough: '2026-10-05' })
      }),
    )
  })
})

describe('meta', () => {
  it('is readable by members and never writable from the app', async () => {
    await seed(`${CASA}/meta/reports`, { lastMonthly: null })
    const anna = db(member(env, ANNA))
    await assertSucceeds(getDoc(doc(anna, `${CASA}/meta/reports`)))
    await assertFails(setDoc(doc(anna, `${CASA}/meta/reports`), { lastMonthly: 'x' }))
    await assertFails(getDoc(doc(db(member(env, STRANGER)), `${CASA}/meta/reports`)))
  })
})

describe('cars', () => {
  const noDocuments = { registrationFront: null, registrationBack: null, insurance: null }
  const newCar = (uid: string, overrides: Record<string, unknown> = {}) => ({
    name: 'Panda',
    icon: 'Car',
    color: 'sky',
    fuel: 'petrol',
    plate: 'AB123CD',
    initialKm: 45000,
    startDate: '2026-12-01',
    endDate: null,
    endKm: null,
    documents: noDocuments,
    createdBy: uid,
    createdAt: serverTimestamp(),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
    ...overrides,
  })
  const photo = (path: string) => ({ path, width: 10, height: 10, sizeBytes: 1000, uploadedAt: serverTimestamp() })
  const stamps = (uid: string) => ({ updatedBy: uid, updatedAt: serverTimestamp() })

  it('lets a member add, conclude, reopen and delete a car', async () => {
    const anna = db(member(env, ANNA))
    const marco = db(member(env, MARCO))
    const path = `${CASA}/cars/c1`
    await assertSucceeds(setDoc(doc(anna, path), newCar(ANNA.uid)))
    await assertSucceeds(updateDoc(doc(marco, path), { endDate: '2026-12-20', endKm: 46000, ...stamps(MARCO.uid) }))
    await assertSucceeds(updateDoc(doc(anna, path), { endDate: null, endKm: null, ...stamps(ANNA.uid) }))
    await assertSucceeds(deleteDoc(doc(marco, path)))
  })

  it('rejects malformed cars', async () => {
    const anna = db(member(env, ANNA))
    for (const bad of [
      { name: '' },
      { fuel: 'water' },
      { initialKm: -1 },
      { initialKm: 12.5 },
      { startDate: 'ieri' },
      { endKm: 50000 },
      { extra: true },
      { documents: {} },
    ]) {
      await assertFails(setDoc(doc(anna, `${CASA}/cars/bad`), newCar(ANNA.uid, bad)))
    }
  })

  it("accepts document photos only from the car's own folder", async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/cars/c1`), newCar(ANNA.uid)))
    const set = (path: string) =>
      updateDoc(doc(anna, `${CASA}/cars/c1`), { 'documents.insurance': photo(path), ...stamps(ANNA.uid) })
    await assertSucceeds(set('households/casa/cars/c1/a.webp'))
    await assertFails(set('households/casa/cars/c2/a.webp'))
    await assertFails(set('households/amici/cars/c1/a.webp'))
  })

  it('keeps cars inside their house', async () => {
    const mina = db(member(env, MINA))
    await setDoc(doc(db(member(env, ANNA)), `${CASA}/cars/c1`), newCar(ANNA.uid))
    await assertFails(getDoc(doc(mina, `${CASA}/cars/c1`)))
    await assertFails(setDoc(doc(mina, `${CASA}/cars/c2`), newCar(MINA.uid)))
    await assertSucceeds(setDoc(doc(mina, `${AMICI}/cars/c1`), newCar(MINA.uid)))
  })

  it('accepts deadlines, whole and well-formed', async () => {
    const anna = db(member(env, ANNA))
    const deadlines = {
      registeredOn: '2019-05-10',
      tax: '2027-01-31',
      insurance: '2027-03-15',
      insuranceMonths: 6,
      insurer: 'Unipol',
      inspection: null,
      service: null,
      serviceKm: 60000,
      serviceEveryMonths: 24,
      serviceEveryKm: 20000,
    }
    await assertSucceeds(setDoc(doc(anna, `${CASA}/cars/c1`), newCar(ANNA.uid)))
    const save = (value: unknown) => updateDoc(doc(anna, `${CASA}/cars/c1`), { deadlines: value, ...stamps(ANNA.uid) })
    await assertSucceeds(save(deadlines))
    await assertSucceeds(save(null))
    for (const bad of [{ tax: 'gennaio' }, { insuranceMonths: 3 }, { serviceEveryMonths: 0 }, { serviceKm: -1 }, { extra: 1 }]) {
      await assertFails(save({ ...deadlines, ...bad }))
    }
    await assertFails(save({ tax: '2027-01-31' }))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/expenses/b1`), newExpense(ANNA.uid, { carId: 'c1', carDeadline: 'tax' })))
    await assertFails(setDoc(doc(anna, `${CASA}/expenses/b2`), newExpense(ANNA.uid, { carDeadline: 'party' })))
  })

  it('accepts km and litres on an expense, and refuses nonsense', async () => {
    const anna = db(member(env, ANNA))
    const refuel = { energy: 'petrol', quantity: 38520, full: true }
    const save = (overrides: Record<string, unknown>) =>
      setDoc(doc(anna, `${CASA}/expenses/e${Math.random()}`), newExpense(ANNA.uid, overrides))
    await assertSucceeds(save({ carId: 'c1', odometerKm: 45230, refuel }))
    await assertSucceeds(save({ carId: 'c1', odometerKm: null, refuel: { ...refuel, quantity: null } }))
    await assertSucceeds(save({ carId: null, odometerKm: null, refuel: null }))
    await assertFails(save({ odometerKm: -5 }))
    await assertFails(save({ odometerKm: 'tanti' }))
    await assertFails(save({ refuel: { ...refuel, quantity: 0 } }))
    await assertFails(save({ refuel: { ...refuel, quantity: 38.52 } }))
    await assertFails(save({ refuel: { ...refuel, energy: 'coal' } }))
    await assertFails(save({ refuel: { quantity: 38520 } }))
  })

  it('accepts a car on recurring expenses and the car setting on categories', async () => {
    const anna = db(member(env, ANNA))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/recurring/r1`), newRecurring(ANNA.uid, { carId: 'c1' })))
    await assertFails(setDoc(doc(anna, `${CASA}/recurring/r2`), newRecurring(ANNA.uid, { carId: 7 })))
    await assertSucceeds(setDoc(doc(anna, `${CASA}/categories/k1`), newCategory(ANNA.uid, { car: 'fuel' })))
    await assertFails(setDoc(doc(anna, `${CASA}/categories/k2`), newCategory(ANNA.uid, { car: 'boat' })))
  })
})
