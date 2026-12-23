import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import styles from '../analysis/charts/charts.module.css'
import { copy, fill } from '../copy/it'
import { useElementWidth } from '../hooks/useElementWidth'
import { daysBetween, formatShortDate } from '../lib/dates'
import carStyles from './TrendChart.module.css'

const PLOT = 110
const TOP = 14
const AXIS = 26
const RIGHT = 14

export interface TrendPoint {
  key: string
  date: string
  value: number
}

interface TrendChartProps {
  title: string
  /** At least two, oldest first. */
  points: TrendPoint[]
  format: (value: number) => string
  /** Axis labels (without the unit, already in the title). */
  formatTick: (value: number) => string
  unit: string
}

/**
 * One value over time (consumption, price per litre). The axis doesn't start
 * at zero: what matters here is the change, and both ends are labelled. The
 * same numbers are in the "Rifornimenti" list below it.
 */
export function TrendChart({ title, points, format, formatTick, unit }: TrendChartProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const width = useElementWidth(wrap)
  const titleId = useId()
  const [active, setActive] = useState<number | null>(null)

  const values = points.map((p) => p.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const pad = (high - low || high * 0.1 || 1) * 0.15
  const [min, max] = [low - pad, high + pad]
  const ticks = high === low ? [low] : [low, high]
  const left = Math.max(...ticks.map((t) => formatTick(t).length)) * 7 + 10
  const base = TOP + PLOT
  const first = points[0]
  const last = points[points.length - 1]
  const span = Math.max(daysBetween(first.date, last.date), 1)
  const plotWidth = Math.max(width - left - RIGHT, 10)
  const x = (p: TrendPoint) => left + (daysBetween(first.date, p.date) / span) * plotWidth
  const y = (value: number) => base - ((value - min) / (max - min)) * PLOT

  const shown = points[active ?? points.length - 1] ?? last
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)},${y(p.value).toFixed(1)}`).join('')

  function pick(event: PointerEvent<SVGElement>) {
    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect()
    if (!box) return
    const at = event.clientX - box.left
    let best = 0
    points.forEach((p, i) => {
      if (Math.abs(x(p) - at) < Math.abs(x(points[best]) - at)) best = i
    })
    setActive(best)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const step = event.key === 'ArrowRight' ? 1 : -1
      setActive((current) => Math.min(Math.max((current ?? points.length - 1) + step, 0), points.length - 1))
    } else if (event.key === 'Escape') setActive(null)
  }

  return (
    <figure className={carStyles.figure}>
      <figcaption id={titleId} className={carStyles.caption}>
        <span>
          {title} <span className={carStyles.unit}>({unit})</span>
        </span>
        {/* The point under the finger, or the latest: a fixed place, never over the line. */}
        <span className={carStyles.value} aria-live="polite">
          <strong>{format(shown.value)}</strong> · {formatShortDate(shown.date)}
        </span>
      </figcaption>
      <div ref={wrap} className={carStyles.plot} style={{ minHeight: base + AXIS }}>
        {width > 0 && (
          <svg
            width={width}
            height={base + AXIS}
            className={styles.timeSvg}
            role="group"
            tabIndex={0}
            aria-label={fill(copy.cars.trendSummary, {
              titolo: title,
              n: points.length,
              da: formatShortDate(first.date),
              a: formatShortDate(last.date),
              primo: format(first.value),
              ultimo: format(last.value),
            })}
            onKeyDown={onKeyDown}
            onBlur={() => setActive(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line x1={left} x2={width - RIGHT} y1={y(t)} y2={y(t)} className={styles.grid} />
                <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className={styles.tick}>
                  {formatTick(t)}
                </text>
              </g>
            ))}
            <text x={left} y={base + 18} className={styles.tick}>
              {formatShortDate(first.date)}
            </text>
            {last.date !== first.date && (
              <text x={width - RIGHT} y={base + 18} textAnchor="end" className={styles.tick}>
                {formatShortDate(last.date)}
              </text>
            )}
            {active !== null && <line x1={x(shown)} x2={x(shown)} y1={TOP} y2={base} className={styles.crosshair} />}
            <path d={line} className={styles.line} />
            <circle cx={x(shown)} cy={y(shown.value)} r={4.5} className={styles.dot} />
            <rect
              x={0}
              y={0}
              width={width}
              height={base + AXIS}
              className={styles.hit}
              onPointerMove={pick}
              onPointerDown={pick}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
            />
          </svg>
        )}
      </div>
    </figure>
  )
}
