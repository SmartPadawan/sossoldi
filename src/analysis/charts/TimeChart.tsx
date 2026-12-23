import { motion } from 'motion/react'
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { copy } from '../../copy/it'
import { useElementWidth } from '../../hooks/useElementWidth'
import { formatCents } from '../../lib/money'
import { bucketLabel, bucketTitle, niceTicks, type Bucket, type Slice } from '../aggregate'
import type { Granularity } from '../periods'
import { formatTick } from './format'
import styles from './charts.module.css'

const PLOT_HEIGHT = 190
const TOP = 18
const X_AXIS = 30
const RIGHT = 10
const BAR_MAX = 24
const GAP = 2
const RADIUS = 4

interface TimeChartProps {
  kind: 'line' | 'stacked'
  buckets: Bucket[]
  granularity: Granularity
  /** The axis spans more than one year. */
  withYear: boolean
  /** Stacked series, bottom first (ignored by the line). */
  series: Slice[]
  onDrill: (slice: Slice) => void
}

/** Rect with rounded top corners only (the data end), square at the baseline. */
function roundedTop(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h)
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`
}

/** Spending over time: a line of the total, or columns stacked by category. */
export function TimeChart({ kind, buckets, granularity, withYear, series, onDrill }: TimeChartProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const width = useElementWidth(wrap)
  const [active, setActive] = useState<number | null>(null)
  const tooltipId = useId()

  const max = Math.max(...buckets.map((b) => b.total), 0)
  const ticks = niceTicks(max)
  const yMax = ticks[ticks.length - 1] || 1
  const left = Math.max(...ticks.map((t) => formatTick(t).length)) * 7 + 10
  const plotWidth = Math.max(width - left - RIGHT, 10)
  const band = plotWidth / Math.max(buckets.length, 1)
  const height = TOP + PLOT_HEIGHT + X_AXIS
  const base = TOP + PLOT_HEIGHT
  const x = (i: number) => left + (i + 0.5) * band
  const y = (cents: number) => base - (cents / yMax) * PLOT_HEIGHT

  const labelEvery = Math.max(1, Math.ceil(buckets.length / Math.max(1, Math.floor(plotWidth / 46))))
  const columnWidth = Math.max(2, Math.min(BAR_MAX, band - GAP, band * 0.72))

  function pick(event: PointerEvent<SVGElement>) {
    const box = event.currentTarget.ownerSVGElement?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect()
    const index = Math.floor((event.clientX - box.left - left) / band)
    setActive(Math.min(Math.max(index, 0), buckets.length - 1))
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const step = event.key === 'ArrowRight' ? 1 : -1
      setActive((current) => Math.min(Math.max((current ?? (step > 0 ? -1 : buckets.length)) + step, 0), buckets.length - 1))
    } else if (event.key === 'Escape') setActive(null)
  }

  const points = buckets.map((b, i) => [x(i), y(b.total)] as const)
  const linePath = points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join('')
  const areaPath = points.length
    ? `${linePath}L${points[points.length - 1][0].toFixed(1)},${base}L${points[0][0].toFixed(1)},${base}Z`
    : ''
  const peak = buckets.reduce((best, b, i) => (b.total > (buckets[best]?.total ?? -1) ? i : best), 0)
  const activeBucket = active !== null ? buckets[active] : null
  const tooltipLeft = active !== null ? Math.min(Math.max(x(active), 90), Math.max(width - 90, 90)) : 0

  return (
    <div ref={wrap} className={styles.time}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className={styles.timeSvg}
          role="group"
          tabIndex={0}
          aria-label={kind === 'line' ? copy.analysis.lineSeries : copy.analysis.chartTypes.stacked}
          aria-describedby={activeBucket ? tooltipId : undefined}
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
          {buckets.map((b, i) =>
            i % labelEvery === 0 ? (
              <text key={b.from} x={x(i)} y={base + 20} textAnchor="middle" className={styles.tick}>
                {bucketLabel(b, granularity, withYear)}
              </text>
            ) : null,
          )}

          {/* Stacked: each band is a hit area behind its column (segments stay tappable). */}
          {kind === 'stacked' &&
            buckets.map((b, i) => (
              <rect
                key={`hit-${b.from}`}
                x={left + i * band}
                y={TOP}
                width={band}
                height={PLOT_HEIGHT}
                className={styles.hitBand}
                onPointerMove={() => setActive(i)}
                onPointerDown={() => setActive(i)}
                onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
              />
            ))}

          {active !== null && <line x1={x(active)} x2={x(active)} y1={TOP} y2={base} className={styles.crosshair} />}

          {kind === 'line' ? (
            <>
              <path d={areaPath} className={styles.area} />
              <motion.path
                // New data draws itself again (a stale path would stop halfway).
                key={linePath}
                d={linePath}
                className={styles.line}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
              {buckets[peak]?.total > 0 && (
                <text x={x(peak)} y={y(buckets[peak].total) - 10} textAnchor="middle" className={styles.peak}>
                  {formatTick(buckets[peak].total)}
                </text>
              )}
              {points.length > 0 && (
                <circle
                  cx={points[active ?? points.length - 1][0]}
                  cy={points[active ?? points.length - 1][1]}
                  r={4}
                  className={styles.dot}
                />
              )}
            </>
          ) : (
            buckets.map((b, i) => {
              let top = base
              const stack = series
                .map((s) => ({ s, cents: b.values.get(s.key) ?? 0 }))
                .filter((v) => v.cents > 0)
              return (
                <g
                  key={b.from}
                  style={{ opacity: active !== null && active !== i ? 0.45 : 1 }}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
                >
                  {stack.map(({ s, cents }, j) => {
                    const h = (cents / yMax) * PLOT_HEIGHT
                    const segmentTop = top - h
                    const bottomGap = j === 0 ? 0 : GAP
                    const visible = Math.max(h - bottomGap, 1)
                    top = segmentTop
                    const isTop = j === stack.length - 1
                    const cx = x(i) - columnWidth / 2
                    const drill = s.drillId !== null
                    const common = {
                      fill: s.color,
                      className: drill ? styles.drillable : undefined,
                      onClick: drill ? () => onDrill(s) : undefined,
                    }
                    return isTop ? (
                      <path key={s.key} d={roundedTop(cx, segmentTop, columnWidth, visible, RADIUS)} {...common} />
                    ) : (
                      <rect key={s.key} x={cx} y={segmentTop} width={columnWidth} height={visible} {...common} />
                    )
                  })}
                </g>
              )
            })
          )}

          {/* Line: the whole plot finds the nearest point, on top of the marks. */}
          {kind === 'line' && (
            <rect
              x={left}
              y={TOP}
              width={plotWidth}
              height={PLOT_HEIGHT}
              className={styles.hit}
              onPointerMove={pick}
              onPointerDown={pick}
              onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
            />
          )}
        </svg>
      )}

      {activeBucket && (
        <div id={tooltipId} className={styles.tooltip} style={{ left: tooltipLeft }} role="status">
          <span className={styles.tooltipTitle}>{bucketTitle(activeBucket, granularity)}</span>
          {kind === 'stacked' &&
            series
              .filter((s) => (activeBucket.values.get(s.key) ?? 0) > 0)
              .reverse()
              .map((s) => (
                <span key={s.key} className={styles.tooltipRow}>
                  <span className={styles.lineKey} style={{ background: s.color }} aria-hidden="true" />
                  <strong className="amount">{formatCents(activeBucket.values.get(s.key) ?? 0)}</strong>
                  <span>{s.label}</span>
                </span>
              ))}
          <span className={styles.tooltipRow}>
            {kind === 'stacked' && <span className={styles.lineKey} aria-hidden="true" />}
            <strong className="amount">{formatCents(activeBucket.total)}</strong>
            <span>{kind === 'stacked' ? copy.analysis.centerTotal : ''}</span>
          </span>
        </div>
      )}
    </div>
  )
}
