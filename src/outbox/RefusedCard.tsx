import { WarningIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { displayTitle } from '../data/selectors'
import { formatShortDate } from '../lib/dates'
import { formatCents } from '../lib/money'
import { cancelUpload } from '../receipts/queue'
import type { OutboxEntry } from './outbox'
import styles from './RefusedCard.module.css'
import { saveAgain } from './retry'
import { forget, useRefused } from './store'

/** Home: expenses saved on this phone that never made it to the server. Nothing otherwise. */
export function RefusedCard() {
  const user = useCurrentUser()
  const { categoryById } = useData()
  const { showToast } = useToast()
  const entries = useRefused()
  const [busy, setBusy] = useState<string | null>(null)
  const [discarding, setDiscarding] = useState<OutboxEntry | null>(null)
  if (entries.length === 0) return null

  async function retry(entry: OutboxEntry) {
    if (!navigator.onLine) {
      showToast(copy.outbox.offline, 'error')
      return
    }
    setBusy(entry.expense.id)
    try {
      await saveAgain(entry, user.uid)
      showToast(copy.outbox.saved, 'success')
    } catch (error) {
      console.warn('Refused again', error)
      showToast(copy.outbox.refusedAgain, 'error')
    } finally {
      setBusy(null)
    }
  }

  function discard(entry: OutboxEntry) {
    forget(entry.expense.id)
    cancelUpload(entry.expense.id).catch((error: unknown) => console.warn('Photo not discarded', error))
    setDiscarding(null)
  }

  return (
    <section className={styles.card} aria-labelledby="refused-title" role="alert">
      <h2 id="refused-title" className={styles.title}>
        <WarningIcon size={24} weight="fill" aria-hidden="true" />
        {entries.length === 1 ? copy.outbox.titleOne : fill(copy.outbox.titleMany, { n: entries.length })}
      </h2>
      <p className={styles.muted}>{copy.outbox.intro}</p>
      <ul className={styles.list}>
        {entries.map((entry) => (
          <li key={entry.expense.id} className={styles.item}>
            <p className={styles.line}>
              <strong>{displayTitle(entry.expense, categoryById)}</strong>
              <strong className="amount">{formatCents(entry.expense.amountCents)}</strong>
            </p>
            <p className={styles.muted}>
              {formatShortDate(entry.expense.date)} ·{' '}
              {entry.kind === 'create' ? copy.outbox.kindNew : copy.outbox.kindEdit}
            </p>
            <div className={styles.actions}>
              <Button disabled={busy !== null} onClick={() => void retry(entry)}>
                {copy.outbox.retry}
              </Button>
              <Button variant="soft" disabled={busy !== null} onClick={() => setDiscarding(entry)}>
                {copy.outbox.discard}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {discarding && (
        <ConfirmDialog
          title={discarding.kind === 'create' ? copy.outbox.discardTitle : copy.outbox.discardEditTitle}
          message={fill(discarding.kind === 'create' ? copy.outbox.discardMessage : copy.outbox.discardEditMessage, {
            titolo: displayTitle(discarding.expense, categoryById),
            importo: formatCents(discarding.expense.amountCents),
          })}
          confirmLabel={copy.outbox.discard}
          cancelLabel={copy.expense.cancel}
          onCancel={() => setDiscarding(null)}
          onConfirm={() => discard(discarding)}
        />
      )}
    </section>
  )
}
