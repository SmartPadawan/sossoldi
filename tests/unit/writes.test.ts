import { describe, expect, it } from 'vitest'
import {
  readWrites,
  saveWrites,
  writeArrived,
  writeConfirmed,
  writeRefused,
  writesKey,
  type WriteEntry,
} from '../../src/outbox/writes.ts'

const AT = Date.parse('2026-12-24T10:00:00Z')
const entry = (token: string, extra: Partial<WriteEntry> = {}): WriteEntry => ({
  token,
  kind: 'category',
  action: 'update',
  id: 'casa',
  at: AT,
  status: 'sending',
  ...extra,
})

describe('writes waiting for an answer', () => {
  it('forgets the ones the server took, with older refusals of the same thing', () => {
    const list = [entry('a', { status: 'refused' }), entry('b'), entry('c', { id: 'altra', status: 'refused' })]
    expect(writeConfirmed(list, 'b').map((e) => e.token)).toEqual(['c'])
    expect(writeConfirmed(list, 'unknown')).toEqual(list)
  })

  it('keeps one refusal for each thing, and not too many', () => {
    const twice = writeRefused(writeRefused([entry('a'), entry('b')], 'a'), 'b')
    expect(twice.map((e) => [e.token, e.status])).toEqual([['b', 'refused']])
    let many: WriteEntry[] = []
    for (let i = 0; i < 40; i++) many = writeRefused([...many, entry(`t${i}`, { id: `c${i}` })], `t${i}`)
    expect(many).toHaveLength(30)
    expect(many.at(-1)?.id).toBe('c39')
  })

  it('survives on the phone, and an unreadable note counts as none', () => {
    const data = new Map<string, string>()
    const store = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    }
    saveWrites(store, 'casa', [entry('a')])
    expect(readWrites(store, 'casa')).toEqual([entry('a')])
    expect(readWrites(store, 'amici')).toEqual([])
    saveWrites(store, 'casa', [])
    expect(data.size).toBe(0)
    data.set(writesKey('casa'), '{oops')
    expect(readWrites(store, 'casa')).toEqual([])
  })
})

describe('did a write from another time arrive?', () => {
  const before = { name: 'Vecchia', frequency: { type: 'monthly', day: 1 }, updatedAt: '2026-12-01T00:00:00.000Z' }

  it('yes when the document says what was written, whatever the order of the keys', () => {
    const fields = { name: 'Nuova', frequency: { day: 1, type: 'monthly' }, note: undefined }
    expect(writeArrived(entry('a', { fields }), { ...before, name: 'Nuova' })).toBe(true)
  })

  it('no when it is still as before', () => {
    expect(writeArrived(entry('a', { fields: { name: 'Nuova' } }), before)).toBe(false)
  })

  it('yes when somebody changed it again later', () => {
    const later = { ...before, name: 'Ancora', updatedAt: '2026-12-24T11:00:00.000Z' }
    expect(writeArrived(entry('a', { fields: { name: 'Nuova' } }), later)).toBe(true)
  })

  it('a new one must be there, a deleted one must not', () => {
    expect(writeArrived(entry('a', { action: 'create' }), null)).toBe(false)
    expect(writeArrived(entry('a', { action: 'create' }), before)).toBe(true)
    expect(writeArrived(entry('a', { action: 'delete' }), null)).toBe(true)
    expect(writeArrived(entry('a', { action: 'delete' }), before)).toBe(false)
    // Changed here, deleted there: nothing to do again. An import rule may be a new one.
    expect(writeArrived(entry('a', { fields: { name: 'Nuova' } }), null)).toBe(true)
    expect(writeArrived(entry('a', { kind: 'importRule', fields: { title: 'Bar' } }), null)).toBe(false)
  })
})
