/**
 * Firestore REST values <-> plain JavaScript.
 * https://firebase.google.com/docs/firestore/reference/rest/v1/Value
 */

export type FirestoreValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { timestampValue: string }
  | { stringValue: string }
  | { arrayValue: { values?: FirestoreValue[] } }
  | { mapValue: { fields?: Record<string, FirestoreValue> } }

export type Fields = Record<string, FirestoreValue>

/** A timestamp read from Firestore (kept as an ISO string). */
export class Timestamp {
  readonly iso: string
  constructor(iso: string) {
    this.iso = iso
  }
}

export type Plain = null | boolean | number | string | Timestamp | Plain[] | { [key: string]: Plain }

export function decodeValue(value: FirestoreValue): Plain {
  if ('nullValue' in value) return null
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return value.doubleValue
  if ('timestampValue' in value) return new Timestamp(value.timestampValue)
  if ('stringValue' in value) return value.stringValue
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decodeValue)
  if ('mapValue' in value) return decodeFields(value.mapValue.fields ?? {})
  return null
}

export function decodeFields(fields: Fields): { [key: string]: Plain } {
  const out: { [key: string]: Plain } = {}
  for (const [key, value] of Object.entries(fields)) out[key] = decodeValue(value)
  return out
}

export function encodeValue(value: Plain | undefined): FirestoreValue {
  if (value === null || value === undefined) return { nullValue: null }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  }
  if (typeof value === 'string') return { stringValue: value }
  if (value instanceof Timestamp) return { timestampValue: value.iso }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } }
  return { mapValue: { fields: encodeFields(value) } }
}

export function encodeFields(data: { [key: string]: Plain | undefined }): Fields {
  const out: Fields = {}
  for (const [key, value] of Object.entries(data)) out[key] = encodeValue(value)
  return out
}
