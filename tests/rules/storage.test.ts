import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { getBytes, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { createEnv, ANNA, member, MINA, STRANGER, unverified, MARCO } from './setup.ts'

const PATH = 'households/casa/receipts/e1/scontrino.webp'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await createEnv()
})

afterAll(async () => {
  await env.cleanup()
})

beforeEach(async () => {
  await env.clearStorage()
})

function storage(ctx: ReturnType<RulesTestEnvironment['authenticatedContext']>): FirebaseStorage {
  return ctx.storage() as unknown as FirebaseStorage
}

const bytes = (size: number) => new Uint8Array(size).fill(7)

describe('receipts', () => {
  it('lets a member upload a compressed photo and the other member read it', async () => {
    await assertSucceeds(
      uploadBytes(ref(storage(member(env, ANNA)), PATH), bytes(200_000), { contentType: 'image/webp' }),
    )
    await assertSucceeds(getBytes(ref(storage(member(env, MARCO)), PATH)))
  })

  it('denies accounts outside the allowlist', async () => {
    await assertFails(
      uploadBytes(ref(storage(member(env, STRANGER)), PATH), bytes(1000), { contentType: 'image/jpeg' }),
    )
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage() as unknown as FirebaseStorage, PATH), bytes(1000), {
        contentType: 'image/webp',
      })
    })
    await assertFails(getBytes(ref(storage(member(env, STRANGER)), PATH)))
    await assertFails(getBytes(ref(env.unauthenticatedContext().storage() as unknown as FirebaseStorage, PATH)))
  })

  it("keeps each house's receipts to itself", async () => {
    const minaPath = 'households/amici/receipts/m1/scontrino.webp'
    await assertSucceeds(
      uploadBytes(ref(storage(member(env, MINA)), minaPath), bytes(1000), { contentType: 'image/webp' }),
    )
    await assertSucceeds(getBytes(ref(storage(member(env, MINA)), minaPath)))
    await assertFails(getBytes(ref(storage(member(env, ANNA)), minaPath)))
    await assertFails(
      uploadBytes(ref(storage(member(env, ANNA)), minaPath), bytes(1000), { contentType: 'image/webp' }),
    )

    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage() as unknown as FirebaseStorage, PATH), bytes(1000), {
        contentType: 'image/webp',
      })
    })
    await assertFails(getBytes(ref(storage(member(env, MINA)), PATH)))
    await assertFails(
      uploadBytes(ref(storage(member(env, MINA)), PATH), bytes(1000), { contentType: 'image/webp' }),
    )
    await assertFails(
      uploadBytes(ref(storage(member(env, MINA)), 'households/altra/receipts/x/a.webp'), bytes(1000), {
        contentType: 'image/webp',
      }),
    )
  })

  it('denies an allowlisted email that is not verified', async () => {
    await assertFails(
      uploadBytes(ref(storage(unverified(env, MARCO)), PATH), bytes(1000), { contentType: 'image/jpeg' }),
    )
  })

  it('rejects files larger than 2 MB', async () => {
    await assertFails(
      uploadBytes(ref(storage(member(env, ANNA)), PATH), bytes(2 * 1024 * 1024 + 1), {
        contentType: 'image/webp',
      }),
    )
  })

  it('rejects files that are not images', async () => {
    await assertFails(
      uploadBytes(ref(storage(member(env, ANNA)), 'households/casa/receipts/e1/virus.jpg'), bytes(1000), {
        contentType: 'application/pdf',
      }),
    )
    await assertFails(
      uploadBytes(ref(storage(member(env, ANNA)), 'households/casa/receipts/e1/x.svg'), bytes(1000), {
        contentType: 'image/svg+xml',
      }),
    )
  })

  it('denies paths outside the receipts folder', async () => {
    await assertFails(
      uploadBytes(ref(storage(member(env, ANNA)), 'altro/foto.jpg'), bytes(1000), { contentType: 'image/jpeg' }),
    )
  })
})

describe('car documents', () => {
  const CAR_PATH = 'households/casa/cars/c1/libretto.webp'
  const webp = { contentType: 'image/webp' }

  it('are for the house only, and photos only', async () => {
    await assertSucceeds(uploadBytes(ref(storage(member(env, ANNA)), CAR_PATH), bytes(1000), webp))
    await assertSucceeds(getBytes(ref(storage(member(env, MARCO)), CAR_PATH)))
    await assertFails(getBytes(ref(storage(member(env, MINA)), CAR_PATH)))
    await assertFails(uploadBytes(ref(storage(member(env, MINA)), CAR_PATH), bytes(1000), webp))
    await assertFails(
      uploadBytes(ref(storage(member(env, ANNA)), 'households/casa/cars/c1/polizza.pdf'), bytes(1000), {
        contentType: 'application/pdf',
      }),
    )
    await assertFails(uploadBytes(ref(storage(member(env, ANNA)), CAR_PATH), bytes(2 * 1024 * 1024 + 1), webp))
  })
})
