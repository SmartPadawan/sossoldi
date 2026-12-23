import { useCallback, useSyncExternalStore } from 'react'
import { safeLocalStorage } from '../budget/budget'

/**
 * On/off preferences kept on this phone only (localStorage): each person
 * chooses on their own device. Every screen using the same key updates at once.
 */
export type PreferenceKey = 'showSplitByMember'

const PREFIX = 'sossoldi:pref:'
const CHANGE_EVENT = 'sossoldi:preference'

function read(key: PreferenceKey, fallback: boolean): boolean {
  const value = safeLocalStorage()?.getItem(PREFIX + key)
  return value === null || value === undefined ? fallback : value === '1'
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function usePreference(key: PreferenceKey, fallback = false): [boolean, (value: boolean) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => read(key, fallback),
    () => fallback,
  )
  const set = useCallback(
    (next: boolean) => {
      try {
        safeLocalStorage()?.setItem(PREFIX + key, next ? '1' : '0')
      } catch {
        // Storage full or blocked: the choice lasts until the app is closed.
      }
      window.dispatchEvent(new Event(CHANGE_EVENT))
    },
    [key],
  )
  return [value, set]
}
