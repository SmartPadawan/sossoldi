/** Firestore values → JSON: timestamps become ISO strings, the rest is copied. */
export function toJson(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value
  if (typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString()
  }
  if (Array.isArray(value)) return value.map(toJson)
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toJson(v)]))
}
