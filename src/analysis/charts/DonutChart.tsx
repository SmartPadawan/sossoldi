import { motion } from 'motion/react'
import { useState } from 'react'
import { copy, fill } from '../../copy/it'
import { formatCents } from '../../lib/money'
import type { Slice } from '../aggregate'
import { formatShare } from './format'
import styles from './charts.module.css'

const SIZE = 220
const RADIUS = 84
const STROKE = 30
const CIRCUMFERENCE = 2 * Math.PI * RADIUS
/** Surface gap between segments, in px along the ring. */
const GAP = 2

interface DonutChartProps {
  marks: Slice[]
  total: number
  onDrill: (slice: Slice) => void
}

/** Part-to-whole ring (at most 6 marks, see foldSmall) with the total in the middle. */
export function DonutChart({ marks, total, onDrill }: DonutChartProps) {
  const [active, setActive] = useState<string | null>(null)
  const focused = marks.find((m) => m.key === active) ?? null
  const gap = marks.length > 1 ? GAP : 0

  const segments = marks.map((mark, i) => {
    const start = marks.slice(0, i).reduce((sum, m) => sum + m.share, 0) * CIRCUMFERENCE
    return { mark, start, length: Math.max(mark.share * CIRCUMFERENCE - gap, 1) }
  })

  return (
    <div className={styles.donut}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={styles.donutSvg} role="group" aria-label={copy.analysis.chartTypes.donut}>
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          {segments.map(({ mark, start, length }, i) => {
            const label = fill(copy.analysis.sliceLabel, {
              nome: mark.label,
              importo: formatCents(mark.cents),
              pct: formatShare(mark.share),
            })
            const drill = mark.drillId !== null
            return (
              <motion.circle
                key={mark.key}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                fill="none"
                stroke={mark.color}
                strokeWidth={STROKE}
                className={`${styles.segment} ${drill ? styles.drillable : ''}`}
                style={{ opacity: focused && focused.key !== mark.key ? 0.35 : 1 }}
                initial={{ strokeDasharray: `0 ${CIRCUMFERENCE}`, strokeDashoffset: -start }}
                animate={{
                  strokeDasharray: `${length} ${CIRCUMFERENCE - length}`,
                  strokeDashoffset: -start,
                }}
                transition={{ duration: 0.6, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                role="button"
                tabIndex={0}
                aria-label={drill ? `${label}. ${fill(copy.analysis.openSubcategories, { nome: mark.label })}` : label}
                onPointerEnter={() => setActive(mark.key)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(mark.key)}
                onBlur={() => setActive(null)}
                onClick={() => (drill ? onDrill(mark) : setActive(mark.key))}
                onKeyDown={(event) => {
                  if ((event.key === 'Enter' || event.key === ' ') && drill) {
                    event.preventDefault()
                    onDrill(mark)
                  }
                }}
              />
            )
          })}
        </g>
      </svg>
      <div className={styles.donutCenter} aria-live="polite">
        <span className={styles.centerLabel}>{focused ? focused.label : copy.analysis.centerTotal}</span>
        <span className={`${styles.centerValue} amount`}>{formatCents(focused ? focused.cents : total)}</span>
        {focused && <span className={styles.centerShare}>{formatShare(focused.share)}%</span>}
      </div>
    </div>
  )
}
