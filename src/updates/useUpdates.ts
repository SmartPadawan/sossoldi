import { useEffect, useState } from 'react'
import { householdId } from '../data/refs'
import { canUpdate, checkUpdates, knownUpdates, type News } from './news'

/** News of the versions this copy doesn't have yet (always none upstream and for guests). */
export function useUpdates(): News[] {
  const enabled = canUpdate(householdId())
  const [updates, setUpdates] = useState<News[]>(() => (enabled ? knownUpdates() : []))
  useEffect(() => {
    if (!enabled) return
    let active = true
    void checkUpdates().then((news) => active && setUpdates(news))
    return () => {
      active = false
    }
  }, [enabled])
  return updates
}
