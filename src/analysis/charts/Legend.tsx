import { CaretRightIcon } from '@phosphor-icons/react'
import type { CSSProperties } from 'react'
import { copy } from '../../copy/it'
import { formatCents } from '../../lib/money'
import type { Slice } from '../aggregate'
import { formatShare } from './format'
import styles from './charts.module.css'

interface LegendProps {
  slices: Slice[]
  /** Keys shown as "Altre" in the chart. */
  folded: ReadonlySet<string>
  onOpen: (slice: Slice) => void
}

/** Name, amount and share of every entry: the chart's key and its readable twin. */
export function Legend({ slices, folded, onOpen }: LegendProps) {
  return (
    <ul className={styles.legend}>
      {slices.map((slice) => (
        <li key={slice.key}>
          <button type="button" className={styles.legendRow} onClick={() => onOpen(slice)}>
            <span
              className={styles.swatch}
              style={{ '--swatch': folded.has(slice.key) ? 'var(--chart-other)' : slice.color } as CSSProperties}
              aria-hidden="true"
            />
            <span className={styles.legendName}>
              <span>{slice.label}</span>
              {folded.has(slice.key) && <span className={styles.legendNote}>{copy.analysis.inOther}</span>}
            </span>
            <span className={`${styles.legendValue} amount`}>{formatCents(slice.cents)}</span>
            <span className={styles.legendShare}>{formatShare(slice.share)}%</span>
            <CaretRightIcon size={16} aria-hidden="true" className={styles.legendChevron} />
          </button>
        </li>
      ))}
    </ul>
  )
}
