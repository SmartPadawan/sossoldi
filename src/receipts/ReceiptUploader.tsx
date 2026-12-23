import { useEffect } from 'react'
import { onOutboxChange } from '../outbox/store'
import { onQueueChange } from './queue'
import { processReceiptQueue } from './uploader'

const RETRY_MS = 60_000

/** Drains the receipt queue: at start, when back online, on new jobs, and every minute. */
export function ReceiptUploader() {
  useEffect(() => {
    const run = () => void processReceiptQueue()
    run()
    window.addEventListener('online', run)
    const stop = onQueueChange(run)
    const stopOutbox = onOutboxChange(run)
    const timer = setInterval(run, RETRY_MS)
    return () => {
      window.removeEventListener('online', run)
      stop()
      stopOutbox()
      clearInterval(timer)
    }
  }, [])
  return null
}
