import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { setNewExpenseDraft } from './newExpenseDraft'
import { NEW_EXPENSE, SHEET_PARAM } from './useExpenseSheet'

/** Where the service worker leaves a photo shared from another app (vite.config.ts). */
const CACHE = 'shared-photo'
const ENTRY = '/shared-photo'
export const SHARED_PARAM = 'condiviso'

/** The shared photo, taken out of Cache Storage (so it is used once). */
async function takeSharedPhoto(): Promise<File | null> {
  try {
    const cache = await caches.open(CACHE)
    const response = await cache.match(ENTRY)
    if (!response) return null
    await cache.delete(ENTRY)
    const blob = await response.blob()
    const name = decodeURIComponent(response.headers.get('x-file-name') ?? '') || 'scontrino.jpg'
    return new File([blob], name, { type: blob.type || 'image/jpeg' })
  } catch {
    return null
  }
}

/**
 * "Condividi con So'ssoldi": the app opens on /?condiviso=1. Picks up the
 * photo and opens a new expense with it as the receipt.
 */
export function useSharedPhoto() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const shared = params.has(SHARED_PARAM)

  useEffect(() => {
    if (!shared) return
    let active = true
    void takeSharedPhoto().then((photo) => {
      if (!active) return
      if (photo) setNewExpenseDraft({ photo })
      void navigate(`/?${SHEET_PARAM}=${NEW_EXPENSE}`, { replace: true })
    })
    return () => {
      active = false
    }
  }, [shared, navigate])
}
