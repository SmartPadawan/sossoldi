import { WarningIcon } from '@phosphor-icons/react'
import { useNavigate } from 'react-router'
import { Button } from '../components/Button'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import styles from './RefusedCard.module.css'
import { dismissWrite, useRefusedWrites } from './track'
import { writePlace, type WriteEntry } from './writes'

/** Home: the other changes the server didn't take. What was typed isn't kept: they say what to do again. */
export function RefusedWritesCard() {
  const entries = useRefusedWrites()
  const navigate = useNavigate()
  const { eventById, cars, categoryById, shortcuts } = useData()
  if (entries.length === 0) return null

  function nameOf({ kind, id, name }: WriteEntry): string | undefined {
    if (name) return name
    if (kind === 'event') return eventById.get(id)?.name
    if (kind === 'car') return cars.find((c) => c.id === id)?.name
    if (kind === 'category') return categoryById.get(id)?.name
    if (kind === 'shortcut') return shortcuts.find((s) => s.id === id)?.title
    return undefined
  }

  function label(entry: WriteEntry): string {
    const cosa = fill(copy.refusedWrites.kinds[entry.kind], { n: entry.count ?? 1 })
    const azione = copy.refusedWrites.actions[entry.action]
    // The order concerns all of them, not the first one moved.
    const nome = entry.action === 'order' ? undefined : nameOf(entry)
    return nome
      ? fill(copy.refusedWrites.named, { cosa, nome, azione })
      : fill(copy.refusedWrites.line, { cosa, azione })
  }

  return (
    <section className={styles.card} aria-labelledby="refused-writes" role="alert">
      <h2 id="refused-writes" className={styles.title}>
        <WarningIcon size={24} weight="fill" aria-hidden="true" />
        {entries.length === 1 ? copy.refusedWrites.titleOne : fill(copy.refusedWrites.titleMany, { n: entries.length })}
      </h2>
      <p className={styles.muted}>{copy.refusedWrites.intro}</p>
      <ul className={styles.list}>
        {entries.map((entry) => (
          <li key={entry.token} className={styles.item}>
            <p>
              <strong>{label(entry)}</strong>
            </p>
            <div className={styles.actions}>
              <Button
                variant="soft"
                onClick={() => {
                  dismissWrite(entry.token)
                  void navigate(writePlace(entry))
                }}
              >
                {copy.refusedWrites.open}
              </Button>
              <Button variant="ghost" onClick={() => dismissWrite(entry.token)}>
                {copy.refusedWrites.dismiss}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
