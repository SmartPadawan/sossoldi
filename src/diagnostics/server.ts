import { safeLocalStorage } from '../budget/budget'

/** When this phone last heard from the server (Altro › Stato). */
const KEY = 'sossoldi:server'

let connected = false

/** Told by the expenses listener: its data is the server's, or only this phone's. */
export function noteServer(answering: boolean): void {
  if (connected || answering) save()
  connected = answering
}

function save() {
  try {
    safeLocalStorage()?.setItem(KEY, String(Date.now()))
  } catch {
    // Storage blocked: known only while the app is open.
  }
}

export function serverContact(): { connected: boolean; last: number | null } {
  const last = Number(safeLocalStorage()?.getItem(KEY))
  return { connected: connected && navigator.onLine, last: Number.isFinite(last) && last > 0 ? last : null }
}
