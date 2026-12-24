/**
 * The last things that went wrong on this phone, for Altro › Stato: what the
 * code reports with console.warn/error, and errors nobody caught. Kept only
 * here (localStorage), without personal data: see clean().
 *
 * Imported first by main.tsx: nothing heavy, nothing that can fail.
 */

export interface LogEntry {
  at: number
  text: string
  /** Same thing, again and again. */
  times: number
}

const KEY = 'sossoldi:log'
const MAX_ENTRIES = 40
const MAX_TEXT = 300

/** One line, with no email, project name, internal address or typed text. */
export function clean(text: string): string {
  return (
    text
      // Firestore's own messages start with the time.
      .replace(/^\[\d{4}-\d\d-\d\dT[\d:.]+Z\]\s*/, '')
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '<email>')
      .replace(/projects\/[\w-]+/g, 'projects/<progetto>')
      .replace(/https?:\/\/[^\s"')]+/g, (url) => (/^https?:\/\/[^/]*googleapis\.com/.test(url) ? '<google>' : '<url>'))
      // The ids of import rules are names of shops.
      .replace(/households\/[\w-]+(?:\/(\w+)\/[^\s"']+)?/g, (_path, collection?: string) =>
        collection ? `households/<casa>/${collection}/<id>` : 'households/<casa>',
      )
      .replace(/[“"«][^”"»]{0,200}[”"»]/g, '"…"')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_TEXT)
  )
}

function describe(value: unknown): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) {
    const { code } = value as { code?: unknown }
    return `${value.name}${typeof code === 'string' ? ` ${code}` : ''}: ${value.message}`
  }
  // Data, perhaps with names and amounts: only what kind of thing it is.
  return value === null || value === undefined || typeof value !== 'object' ? String(value) : '{…}'
}

export function added(entries: readonly LogEntry[], text: string, at: number): LogEntry[] {
  const same = entries.find((e) => e.text === text)
  const next = [...entries.filter((e) => e !== same), { at, text, times: (same?.times ?? 0) + 1 }]
  return next.slice(-MAX_ENTRIES)
}

/** Newest first. */
export function readLog(): LogEntry[] {
  try {
    const entries: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(entries) ? (entries as LogEntry[]).toReversed() : []
  } catch {
    return []
  }
}

function note(...values: unknown[]) {
  try {
    const text = clean(values.map(describe).join(' '))
    if (text) window.localStorage.setItem(KEY, JSON.stringify(added(readLog().toReversed(), text, Date.now())))
  } catch {
    // Storage blocked or full: never make things worse.
  }
}

if (typeof window !== 'undefined') {
  for (const level of ['warn', 'error'] as const) {
    const original = console[level].bind(console)
    console[level] = (...values: unknown[]) => {
      original(...values)
      note(...values)
    }
  }
  window.addEventListener('error', (event) => note('Uncaught', event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => note('Unhandled', event.reason))
}
