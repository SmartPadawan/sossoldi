import { CameraIcon, CloudArrowUpIcon, ImageIcon, TrashIcon, ArrowsCounterClockwiseIcon } from '@phosphor-icons/react'
import { useState, type ChangeEvent } from 'react'
import { Button } from '../components/Button'
import { Skeleton } from '../components/Skeleton'
import { useToast } from '../components/toast-context'
import { copy } from '../copy/it'
import { compressPhoto, PhotoTooLargeError, type CompressedPhoto } from './compress'
import type { ReceiptPreview } from './useReceiptPreview'
import styles from './ReceiptField.module.css'

interface ReceiptFieldProps {
  preview: ReceiptPreview
  onPhoto: (photo: CompressedPhoto) => void
  onRemove: () => void
  onOpen: () => void
  /** Accessible name of the thumbnail button; the receipt's by default. */
  openLabel?: string
}

/** Receipt photo: take/choose, preview, replace, remove. */
export function ReceiptField({ preview, onPhoto, onRemove, onOpen, openLabel }: ReceiptFieldProps) {
  const { showToast } = useToast()
  const [compressing, setCompressing] = useState(false)
  const [replacing, setReplacing] = useState(false)

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setCompressing(true)
    try {
      onPhoto(await compressPhoto(file))
      setReplacing(false)
    } catch (error) {
      console.warn('Photo compression failed', error)
      showToast(error instanceof PhotoTooLargeError ? copy.expense.photoTooLarge : copy.expense.photoUnreadable, 'error')
    } finally {
      setCompressing(false)
    }
  }

  const pickers = (
    <div className={styles.pickers}>
      <label className={styles.picker}>
        <CameraIcon size={24} aria-hidden="true" />
        <span>{copy.expense.takePhoto}</span>
        <input type="file" accept="image/*" capture="environment" onChange={onFile} className={styles.file} />
      </label>
      <label className={styles.picker}>
        <ImageIcon size={24} aria-hidden="true" />
        <span>{copy.expense.choosePhoto}</span>
        <input type="file" accept="image/*" onChange={onFile} className={styles.file} />
      </label>
    </div>
  )

  if (compressing) {
    return (
      <div className={styles.status} role="status">
        <Skeleton width={72} height={96} />
        <span>{copy.expense.compressing}</span>
      </div>
    )
  }

  if (preview.status === 'none') return pickers

  return (
    <div className={styles.current}>
      <div className={styles.row}>
        {preview.status === 'ready' && preview.src ? (
          <button type="button" className={styles.thumb} onClick={onOpen} aria-label={openLabel ?? copy.expense.openReceipt}>
            <img src={preview.src} alt="" />
          </button>
        ) : preview.status === 'loading' ? (
          <Skeleton width={72} height={96} />
        ) : (
          <div className={styles.placeholder} aria-hidden="true">
            <CloudArrowUpIcon size={28} />
          </div>
        )}
        <div className={styles.info}>
          {preview.queued && <p className={styles.note}>{copy.expense.receiptUploading}</p>}
          {preview.status === 'remote-pending' && <p className={styles.note}>{copy.expense.receiptFromOtherPhone}</p>}
          {preview.status === 'unavailable' && <p className={styles.note}>{copy.expense.receiptOffline}</p>}
          <div className={styles.actions}>
            <Button variant="soft" onClick={() => setReplacing((v) => !v)}>
              <ArrowsCounterClockwiseIcon size={18} aria-hidden="true" />
              {replacing ? copy.expense.keepPhoto : copy.expense.replacePhoto}
            </Button>
            <Button variant="ghost" className={styles.remove} onClick={onRemove}>
              <TrashIcon size={18} aria-hidden="true" />
              {copy.expense.removePhoto}
            </Button>
          </div>
        </div>
      </div>
      {replacing && pickers}
    </div>
  )
}
