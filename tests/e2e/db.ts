/** The emulated database seen from outside, as an administrator: to prepare a house and to check what was really saved. */
const PROJECT = 'demo-sossoldi'
const ROOT = `projects/${PROJECT}/databases/(default)/documents`
const API = 'http://127.0.0.1:8080/v1'
const HEADERS = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }

type Plain = string | number | boolean | null | Date | Plain[] | { [key: string]: Plain }
type Value = Record<string, unknown>
export type Fields = Record<string, Plain>

function encode(value: Plain): Value {
  if (value === null) return { nullValue: null }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') return { integerValue: String(value) }
  if (typeof value === 'string') return { stringValue: value }
  if (value instanceof Date) return { timestampValue: value.toISOString() }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } }
  return { mapValue: { fields: encodeAll(value) } }
}
const encodeAll = (fields: Fields) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, encode(v)]))

function decode(value: Value): Plain {
  const [[type, raw]] = Object.entries(value) as [[string, unknown]]
  switch (type) {
    case 'integerValue':
    case 'doubleValue':
      return Number(raw)
    case 'mapValue':
      return decodeAll((raw as { fields?: Record<string, Value> }).fields ?? {})
    case 'arrayValue':
      return ((raw as { values?: Value[] }).values ?? []).map(decode)
    case 'timestampValue':
      return new Date(raw as string)
    default:
      return raw as Plain
  }
}
const decodeAll = (fields: Record<string, Value>): Fields =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]))

async function call(path: string, method = 'GET', body?: unknown): Promise<unknown> {
  const response = await fetch(`${API}/${path}`, {
    method,
    headers: HEADERS,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`)
  return response.json()
}

const COLLECTIONS = [
  'balances',
  'cars',
  'categories',
  'events',
  'expenses',
  'importBatches',
  'importRules',
  'members',
  'meta',
  'recurring',
  'settings',
  'shortcuts',
]

export class House {
  readonly id: string
  constructor(id: string) {
    this.id = id
  }

  private get root() {
    return `${ROOT}/households/${this.id}`
  }

  async list(collection: string): Promise<({ id: string } & Fields)[]> {
    const docs: ({ id: string } & Fields)[] = []
    let token = ''
    do {
      const page = (await call(`${this.root}/${collection}?pageSize=300${token && `&pageToken=${token}`}`)) as {
        documents?: { name: string; fields?: Record<string, Value> }[]
        nextPageToken?: string
      }
      for (const d of page.documents ?? [])
        docs.push({ ...decodeAll(d.fields ?? {}), id: d.name.split('/').pop() ?? '' })
      token = page.nextPageToken ?? ''
    } while (token)
    return docs
  }

  async write(collection: string, docs: Record<string, Fields>): Promise<void> {
    const writes = Object.entries(docs).map(([id, fields]) => ({
      update: { name: `${this.root}/${collection}/${id}`, fields: encodeAll(fields) },
    }))
    for (let i = 0; i < writes.length; i += 400) {
      await call(`${ROOT}:commit`, 'POST', { writes: writes.slice(i, i + 400) })
    }
  }

  async remove(collection: string, id: string): Promise<void> {
    await call(`${this.root}/${collection}/${id}`, 'DELETE')
  }

  async clear(): Promise<void> {
    for (const collection of COLLECTIONS) {
      const names = (await this.list(collection)).map((d) => `${this.root}/${collection}/${d.id}`)
      for (let i = 0; i < names.length; i += 400) {
        await call(`${ROOT}:commit`, 'POST', { writes: names.slice(i, i + 400).map((name) => ({ delete: name })) })
      }
    }
    await call(this.root, 'DELETE')
  }

  /** The server refuses new and edited expenses, categories and events while this is on (see run.ts). */
  async refuseWrites(on: boolean): Promise<void> {
    if (on) await this.write('meta', { e2eRefuse: { on: true } })
    else await this.remove('meta', 'e2eRefuse')
  }

  async expense(title: string): Promise<({ id: string } & Fields) | undefined> {
    return (await this.list('expenses')).find((e) => e.title === title)
  }
}

/** A valid expense document, as the app writes it. */
export function expenseDoc(fields: Fields & { title: string; date: string }): Fields {
  // Never in the future, whatever the time the tests run: the server's stamps can't be.
  const at = new Date(Math.min(Date.parse(`${fields.date}T12:00:00Z`), Date.now() - 60_000))
  return {
    amountCents: 1000,
    categoryId: 'alimentari',
    subcategoryId: null,
    note: '',
    receipt: null,
    receiptPending: false,
    status: 'confirmed',
    recurringId: null,
    dueDate: null,
    postponedTo: null,
    eventId: null,
    deductible: null,
    warrantyUntil: null,
    carId: null,
    odometerKm: null,
    refuel: null,
    carDeadline: null,
    createdBy: 'someone',
    createdAt: at,
    updatedBy: 'someone',
    updatedAt: at,
    ...fields,
  }
}
