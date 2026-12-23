import { CaretRightIcon } from '@phosphor-icons/react'
import { motion } from 'motion/react'
import type { CSSProperties } from 'react'
import { copy, fill } from '../../copy/it'
import { formatCents } from '../../lib/money'
import type { Slice } from '../aggregate'
import { formatShare } from './format'
import styles from './charts.module.css'

/** Horizontal bars, biggest first, value at the tip. Every slice gets its bar. */
export function BarsChart({ slices, onDrill }: { slices: Slice[]; onDrill: (slice: Slice) => void }) {
  const max = Math.max(...slices.map((s) => s.cents), 1)
  return (
    <ul className={styles.bars} aria-label={copy.analysis.chartTypes.bars}>
      {slices.map((slice, i) => {
        const label = fill(copy.analysis.sliceLabel, {
          nome: slice.label,
          importo: formatCents(slice.cents),
          pct: formatShare(slice.share),
        })
        const content = (
          <>
            <span className={styles.barName}>
              {slice.label}
              {slice.drillId && <CaretRightIcon size={14} weight="bold" aria-hidden="true" />}
            </span>
            <span className={styles.barRow}>
              <span className={styles.barTrack}>
                <motion.span
                  className={styles.bar}
                  style={{ '--bar': slice.color } as CSSProperties}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max((slice.cents / max) * 100, 0.8)}%` }}
                  transition={{ duration: 0.5, delay: i * 0.03, ease: [0.22, 1, 0.36, 1] }}
                />
              </span>
              <span className={`${styles.barValue} amount`}>{formatCents(slice.cents)}</span>
            </span>
          </>
        )
        return (
          <li key={slice.key}>
            {slice.drillId ? (
              <button
                type="button"
                className={`${styles.barItem} ${styles.barButton}`}
                aria-label={`${label}. ${fill(copy.analysis.openSubcategories, { nome: slice.label })}`}
                onClick={() => onDrill(slice)}
              >
                {content}
              </button>
            ) : (
              <div className={styles.barItem} aria-label={label} role="group">
                {content}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
