import { getDownloadURL, ref } from 'firebase/storage'
import { storage } from '../firebase/app'

/**
 * Download URLs of uploaded receipts, remembered on the device: with the
 * image cached by the service worker, a receipt seen once opens offline too.
 */
const PREFIX = 'sossoldi:receipt-url:'

function remembered(path: string): string | null {
  try {
    return localStorage.getItem(PREFIX + path)
  } catch {
    return null
  }
}

export function rememberReceiptUrl(path: string, url: string): void {
  try {
    localStorage.setItem(PREFIX + path, url)
  } catch {
    // Storage full or blocked: we'll ask Firebase again next time.
  }
}

export function forgetReceiptUrl(path: string): void {
  try {
    localStorage.removeItem(PREFIX + path)
  } catch {
    // ignore
  }
}

export async function receiptUrl(path: string): Promise<string> {
  const known = remembered(path)
  if (known) return known
  const url = await getDownloadURL(ref(storage, path))
  rememberReceiptUrl(path, url)
  return url
}
