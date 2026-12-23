import { AnimatePresence } from 'motion/react'
import { useState } from 'react'
import { copy, fill } from '../copy/it'
import type { Car, CarDocument } from '../data/types'
import { carPhotoJob } from '../receipts/queue'
import { ReceiptField } from '../receipts/ReceiptField'
import { ReceiptViewer } from '../receipts/ReceiptViewer'
import { usePhotoPreview, type ReceiptDraft } from '../receipts/useReceiptPreview'
import formStyles from '../sheet/ExpenseForm.module.css'
import styles from './CarDocuments.module.css'

const KEEP: ReceiptDraft = { type: 'keep' }

interface CarDocumentFieldProps {
  car: Car | null
  slot: CarDocument
  draft: ReceiptDraft
  onChange: (draft: ReceiptDraft) => void
}

/** Photo of one document in the car sheet: take, choose, replace, remove. */
export function CarDocumentField({ car, slot, draft, onChange }: CarDocumentFieldProps) {
  const preview = usePhotoPreview(
    car ? carPhotoJob(car.id, slot) : null,
    car ? 'unknown' : false,
    car?.documents[slot]?.path ?? null,
    draft,
  )
  const [open, setOpen] = useState(false)
  const label = copy.cars.document[slot]
  return (
    <div role="group" aria-label={label} className={formStyles.field}>
      <span className={styles.name}>{label}</span>
      <ReceiptField
        preview={preview}
        onPhoto={(photo) => onChange({ type: 'set', photo })}
        onRemove={() => onChange({ type: 'remove' })}
        onOpen={() => setOpen(true)}
        openLabel={fill(copy.cars.openDocument, { documento: label })}
      />
      <AnimatePresence>{open && <ReceiptViewer src={preview.src} onClose={() => setOpen(false)} />}</AnimatePresence>
    </div>
  )
}

/** The same photo on the car's page: a thumbnail that opens it; nothing when there's none. */
export function CarDocumentThumb({ car, slot }: { car: Car; slot: CarDocument }) {
  const preview = usePhotoPreview(carPhotoJob(car.id, slot), 'unknown', car.documents[slot]?.path ?? null, KEEP)
  const [open, setOpen] = useState(false)
  if (preview.status === 'none' || preview.status === 'loading') return null
  const label = copy.cars.document[slot]
  return (
    <li>
      <button
        type="button"
        className={styles.thumb}
        onClick={() => setOpen(true)}
        aria-label={fill(copy.cars.openDocument, { documento: label })}
      >
        {preview.src ? <img src={preview.src} alt="" /> : <span className={styles.missing} aria-hidden="true" />}
        <span>{label}</span>
      </button>
      <AnimatePresence>{open && <ReceiptViewer src={preview.src} onClose={() => setOpen(false)} />}</AnimatePresence>
    </li>
  )
}
