import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react'
import { useCallback, useEffect, useState } from 'react'
import { useCurrentUser } from '../../auth/auth-context'
import { Button } from '../../components/Button'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Skeleton } from '../../components/Skeleton'
import { useToast } from '../../components/toast-context'
import { copy, fill } from '../../copy/it'
import { useData } from '../../data/data-context'
import { loadImportBatches, undoImport, type ImportBatch } from '../../data/imports'
import { formatDayMonthInstant } from '../../lib/dates'
import { formatCents } from '../../lib/money'
import styles from '../MoreScreen.module.css'
import { SettingsPage } from './SettingsPage'

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; batches: ImportBatch[] }

/** Altro › Import fatti: the last bank imports, each one can be undone. Needs the network. */
export function ImportHistoryScreen() {
  const user = useCurrentUser()
  const { members } = useData()
  const { showToast } = useToast()
  const [state, setState] = useState<State>({ status: 'loading' })
  const [asking, setAsking] = useState<ImportBatch | null>(null)
  const [undoing, setUndoing] = useState<string | null>(null)

  const load = useCallback(() => {
    setState({ status: 'loading' })
    loadImportBatches()
      .then((batches) => setState({ status: 'ready', batches }))
      .catch((error: unknown) => {
        console.warn('Import history failed', error)
        setState({ status: 'error' })
      })
  }, [])

  useEffect(() => {
    // Async fetch: state is set when Firestore answers.
    // oxlint-disable-next-line react/set-state-in-effect
    load()
  }, [load])

  async function undo(batch: ImportBatch) {
    setAsking(null)
    if (!navigator.onLine) {
      showToast(copy.importHistory.offline, 'error')
      return
    }
    setUndoing(batch.id)
    try {
      const result = await undoImport(batch.id, batch.changes, user.uid)
      showToast(fill(copy.importHistory.undone, { n: result.removed, m: result.restored }), 'success')
      setState((current) =>
        current.status === 'ready'
          ? { status: 'ready', batches: current.batches.filter((b) => b.id !== batch.id) }
          : current,
      )
    } catch (error) {
      console.warn('Undo import failed', error)
      showToast(copy.importHistory.failed, 'error')
    } finally {
      setUndoing(null)
    }
  }

  return (
    <SettingsPage title={copy.importHistory.title} intro={copy.importHistory.intro}>
      {state.status === 'loading' && (
        <>
          <Skeleton width="100%" height={96} />
          <Skeleton width="100%" height={96} />
        </>
      )}
      {state.status === 'error' && (
        <section className={styles.card}>
          <p className={styles.muted}>
            {navigator.onLine ? copy.importHistory.loadFailed : copy.importHistory.offline}
          </p>
          <Button variant="soft" onClick={load}>
            {copy.importHistory.retry}
          </Button>
        </section>
      )}
      {state.status === 'ready' && state.batches.length === 0 && (
        <p className={styles.muted}>{copy.importHistory.empty}</p>
      )}
      {state.status === 'ready' &&
        state.batches.map((batch) => (
          <section key={batch.id} className={styles.card} aria-label={batch.files.join(', ')}>
            <p className={styles.muted}>
              {fill(copy.importHistory.when, {
                data: batch.createdAt ? formatDayMonthInstant(batch.createdAt) : '…',
                nome: members.get(batch.createdBy)?.displayName ?? '',
              })}
            </p>
            <h2 className={styles.heading}>
              {batch.count
                ? fill(copy.importHistory.entry, { n: batch.count, importo: formatCents(batch.totalCents) })
                : copy.importHistory.entryNone}
            </h2>
            {batch.changes.length > 0 && (
              <p className={styles.muted}>{fill(copy.importHistory.changes, { n: batch.changes.length })}</p>
            )}
            <p className={styles.files}>{batch.files.join(' · ')}</p>
            <Button
              variant="soft"
              onClick={() => setAsking(batch)}
              disabled={undoing !== null}
              aria-busy={undoing === batch.id}
            >
              <ArrowCounterClockwiseIcon size={20} aria-hidden="true" />
              {undoing === batch.id ? copy.importHistory.undoing : copy.importHistory.undo}
            </Button>
          </section>
        ))}
      {asking && (
        <ConfirmDialog
          title={copy.importHistory.undoTitle}
          message={fill(
            asking.changes.length ? copy.importHistory.undoMessage : copy.importHistory.undoMessageNoChanges,
            {
              n: asking.count,
              importo: formatCents(asking.totalCents),
              m: asking.changes.length,
            },
          )}
          confirmLabel={copy.importHistory.undoConfirm}
          tone="danger"
          cancelLabel={copy.importHistory.keep}
          onConfirm={() => void undo(asking)}
          onCancel={() => setAsking(null)}
        />
      )}
    </SettingsPage>
  )
}
