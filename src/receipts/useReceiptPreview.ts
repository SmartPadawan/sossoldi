import { useEffect, useState } from 'react'
import type { Expense } from '../data/types'
import type { CompressedPhoto } from './compress'
import { getUploadJob } from './queue'
import { receiptUrl } from './urls'

export type ReceiptDraft = { type: 'keep' } | { type: 'set'; photo: CompressedPhoto } | { type: 'remove' }

export type PreviewStatus =
  | 'none'
  | 'loading'
  | 'ready'
  /** Uploading from the other phone: nothing to show here yet. */
  | 'remote-pending'
  | 'unavailable'

export interface ReceiptPreview {
  src: string | null
  status: PreviewStatus
  /** The photo is still in this phone's upload queue. */
  queued: boolean
}

/** What to show for an expense's receipt, given the unsaved change in the form. */
export function useReceiptPreview(expense: Expense | null, draft: ReceiptDraft): ReceiptPreview {
  // Only these matter: the listener hands out a new expense object on every snapshot.
  return usePhotoPreview(expense?.id ?? null, expense?.hasReceipt ?? false, expense?.receipt?.path ?? null, draft)
}

/**
 * The same for any photo of the upload queue: `jobId` is its queue id, `path`
 * where it is once uploaded. `expected`: whether there is one at all; true
 * without a queued job nor a path means it's on its way from the other phone,
 * "unknown" (car documents) that there is none.
 */
export function usePhotoPreview(
  jobId: string | null,
  expected: boolean | 'unknown',
  path: string | null,
  draft: ReceiptDraft,
): ReceiptPreview {
  const [preview, setPreview] = useState<ReceiptPreview>({ src: null, status: 'loading', queued: false })

  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    const show = (next: ReceiptPreview) => active && setPreview(next)

    if (draft.type === 'set') {
      objectUrl = URL.createObjectURL(draft.photo.blob)
      show({ src: objectUrl, status: 'ready', queued: false })
    } else if (draft.type === 'remove' || !jobId || !expected) {
      show({ src: null, status: 'none', queued: false })
    } else {
      show({ src: null, status: 'loading', queued: false })
      void (async () => {
        const job = await getUploadJob(jobId).catch(() => undefined)
        if (job) {
          objectUrl = URL.createObjectURL(job.blob)
          if (active) show({ src: objectUrl, status: 'ready', queued: true })
          else URL.revokeObjectURL(objectUrl)
          return
        }
        if (path) {
          try {
            show({ src: await receiptUrl(path), status: 'ready', queued: false })
          } catch {
            show({ src: null, status: 'unavailable', queued: false })
          }
          return
        }
        show({ src: null, status: expected === true ? 'remote-pending' : 'none', queued: false })
      })()
    }

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [jobId, expected, path, draft])

  return preview
}
