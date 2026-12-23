import {
  ArrowLeftIcon,
  CalendarCheckIcon,
  CaretRightIcon,
  ChartBarHorizontalIcon,
  ChartBarIcon,
  ChartDonutIcon,
  ChartLineIcon,
  FunnelSimpleIcon,
  type Icon,
} from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  breakdown,
  foldSmall,
  levelKey,
  OTHER,
  sliceTotal,
  timeline,
  type Slice,
} from '../analysis/aggregate'
import { BarsChart } from '../analysis/charts/BarsChart'
import { DonutChart } from '../analysis/charts/DonutChart'
import { Legend } from '../analysis/charts/Legend'
import { TimeChart } from '../analysis/charts/TimeChart'
import { TimeTable } from '../analysis/charts/TimeTable'
import { CategoryFilterSheet } from '../analysis/CategoryFilterSheet'
import {
  analysisRange,
  ANALYSIS_PERIODS,
  granularityFor,
  previousRange,
  type AnalysisPeriod,
  type Range,
} from '../analysis/periods'
import { CHART_KINDS, loadPrefs, savePrefs, type ChartKind } from '../analysis/preferences'
import { useRangeExpenses } from '../analysis/useRangeExpenses'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { CountUp } from '../components/CountUp'
import { EmptyState } from '../components/EmptyState'
import { Screen } from '../components/Screen'
import { Skeleton } from '../components/Skeleton'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { inTotals, isCounted, isOutOfTotals, sumCents } from '../data/selectors'
import { DEFAULT_FILTERS, type MovementFilters } from '../expenses/movementFilters'
import { usePick } from '../hooks/usePick'
import { useUrlOverlay } from '../hooks/useUrlOverlay'
import { addDaysYmd, formatDayMonth } from '../lib/dates'
import { formatCents } from '../lib/money'
import styles from './AnalysisScreen.module.css'

/** Donut and stacked columns: at most this many marks (the rest is "Altre"). */
const MAX_MARKS = 6

const CHART_ICONS: Record<ChartKind, Icon> = {
  donut: ChartDonutIcon,
  bars: ChartBarHorizontalIcon,
  line: ChartLineIcon,
  stacked: ChartBarIcon,
}

/** Movimenti's own period when it matches, else the exact dates. */
function movementPeriod(period: AnalysisPeriod, range: Range): Partial<MovementFilters> {
  if (period === 'last30' || period === 'custom') {
    return { period: 'custom', customFrom: range.from, customTo: range.to }
  }
  return { period }
}

export function AnalysisScreen() {
  const { today, mainCategories, categoryById, subcategoriesOf, outOfTotals } = useData()
  const navigate = useNavigate()
  const levelParam = useUrlOverlay('livello')
  const filterSheet = useUrlOverlay('nascoste')
  const emptyLine = usePick(copy.analysis.empty)
  const ids = { from: useId(), to: useId() }

  const [prefs, setPrefs] = useState(loadPrefs)
  useEffect(() => savePrefs(prefs), [prefs])
  const customFrom = prefs.custom?.from ?? addDaysYmd(today, -13)
  const customTo = prefs.custom?.to ?? today
  const custom = useMemo(() => ({ from: customFrom, to: customTo }), [customFrom, customTo])
  const hidden = useMemo(() => new Set(prefs.hidden), [prefs.hidden])
  const lookup = useMemo(() => ({ categoryById, subcategoriesOf }), [categoryById, subcategoriesOf])

  // Drill-down level in the URL: Android's back gesture goes up a level.
  const parent = levelParam.current ? categoryById.get(levelParam.current) : undefined
  const parentId = parent && parent.parentId === null ? parent.id : null

  const range = useMemo(() => analysisRange(prefs.period, today, custom), [prefs.period, today, custom])
  const previous = useMemo(() => previousRange(prefs.period, range), [prefs.period, range])
  const { expenses, status, retry } = useRangeExpenses(previous.from, range.to)

  const data = useMemo(() => {
    const inPeriod = expenses.filter((e) => e.date >= range.from && e.date <= range.to)
    // Categories "fuori dai totali" stay out of every chart; their sum is shown apart.
    const current = inTotals(inPeriod, outOfTotals)
    const before = inTotals(
      expenses.filter((e) => e.date >= previous.from && e.date <= previous.to),
      outOfTotals,
    )
    const mainSlices = breakdown(current, null, lookup, hidden)
    const slices = parentId ? breakdown(current, parentId, lookup) : mainSlices
    const { marks, folded } = foldSmall(slices, MAX_MARKS)
    const granularity = granularityFor(range)
    const buckets = timeline(current, range, granularity, (e) => {
      const key = levelKey(e, parentId, lookup, parentId ? new Set() : hidden)
      return key !== null && folded.has(key) ? OTHER : key
    })
    return {
      total: sliceTotal(mainSlices),
      outCents: sumCents(inPeriod.filter((e) => isCounted(e) && isOutOfTotals(e, outOfTotals))),
      previousTotal: sliceTotal(breakdown(before, null, lookup, hidden)),
      slices,
      levelTotal: sliceTotal(slices),
      marks,
      folded,
      granularity,
      buckets,
    }
  }, [expenses, range, previous, lookup, hidden, parentId, outOfTotals])

  const loading = status === 'loading'
  const firstLoad = loading && expenses.length === 0

  function setPeriod(period: AnalysisPeriod) {
    setPrefs((p) => ({ ...p, period, custom: period === 'custom' ? custom : p.custom }))
  }

  function setChart(chart: ChartKind) {
    setPrefs((p) => ({ ...p, chart }))
  }

  function drill(slice: Slice) {
    if (slice.drillId) levelParam.open(slice.drillId)
  }

  function openMovements(slice: Slice) {
    if (!slice.target) return
    const filters: MovementFilters = {
      ...DEFAULT_FILTERS,
      ...movementPeriod(prefs.period, range),
      categoryIds: [slice.target.categoryId],
      subcategory: slice.target.subcategory,
    }
    void navigate('/movimenti', { state: { filters } })
  }

  // Comparison with the period before, of the same length.
  const between = { dal: formatDayMonth(previous.from, today), al: formatDayMonth(previous.to, today) }
  // Information only: same neutral look whether spending went up or down.
  let change: string = fill(copy.analysis.noComparison, between)
  if (data.previousTotal > 0) {
    const ratio = (data.total - data.previousTotal) / data.previousTotal
    const pct = Math.round(Math.abs(ratio) * 100)
    if (pct === 0) change = fill(copy.analysis.changeSame, between)
    else change = fill(ratio > 0 ? copy.analysis.changeUp : copy.analysis.changeDown, { ...between, pct })
  }

  const allHidden = mainCategories.length > 0 && mainCategories.every((c) => hidden.has(c.id))
  const hiddenCount = mainCategories.filter((c) => hidden.has(c.id)).length
  const withYear = range.from.slice(0, 4) !== range.to.slice(0, 4)

  function chart() {
    const { marks, slices, levelTotal, buckets, granularity } = data
    switch (prefs.chart) {
      case 'donut':
        return <DonutChart marks={marks} total={levelTotal} onDrill={drill} />
      case 'bars':
        return <BarsChart slices={slices} onDrill={drill} />
      case 'line':
      case 'stacked':
        return (
          <>
            <TimeChart
              kind={prefs.chart}
              buckets={buckets}
              granularity={granularity}
              withYear={withYear}
              series={marks}
              onDrill={drill}
            />
            <TimeTable buckets={buckets} granularity={granularity} />
          </>
        )
    }
  }

  return (
    <Screen title={copy.analysis.title}>
      <Link to="/analisi/anno" className={styles.yearLink}>
        <CalendarCheckIcon size={24} weight="duotone" aria-hidden="true" />
        <span className={styles.yearText}>
          <strong>{copy.yearRecap.menu}</strong>
          <span>{copy.yearRecap.menuHint}</span>
        </span>
        <CaretRightIcon size={18} aria-hidden="true" />
      </Link>

      {/* Filters: one row above everything they scope. */}
      <div className={styles.filters}>
        <div className={styles.periods} role="group" aria-label={copy.analysis.period}>
          {ANALYSIS_PERIODS.map((key) => (
            <Chip key={key} selected={prefs.period === key} onClick={() => setPeriod(key)}>
              {copy.analysis.periods[key]}
            </Chip>
          ))}
        </div>
        {prefs.period === 'custom' && (
          <div className={styles.dates}>
            <label htmlFor={ids.from}>
              {copy.analysis.from}
              <input
                id={ids.from}
                type="date"
                value={custom.from}
                max={custom.to}
                onChange={(e) => e.target.value && setPrefs((p) => ({ ...p, custom: { ...custom, from: e.target.value } }))}
              />
            </label>
            <label htmlFor={ids.to}>
              {copy.analysis.to}
              <input
                id={ids.to}
                type="date"
                value={custom.to}
                min={custom.from}
                onChange={(e) => e.target.value && setPrefs((p) => ({ ...p, custom: { ...custom, to: e.target.value } }))}
              />
            </label>
          </div>
        )}
        <div className={styles.filterRow}>
          <Button variant="soft" className={styles.filterButton} onClick={() => filterSheet.open('1')}>
            <FunnelSimpleIcon size={20} aria-hidden="true" />
            {copy.analysis.filter}
          </Button>
          {hiddenCount > 0 && (
            <span className={styles.hiddenNote}>
              {hiddenCount === 1 ? copy.analysis.hiddenOne : fill(copy.analysis.hiddenMany, { n: hiddenCount })}
            </span>
          )}
        </div>
      </div>

      <section className={styles.card} aria-labelledby="analysis-total">
        <h2 id="analysis-total" className={styles.label}>
          {copy.analysis.total}
        </h2>
        {firstLoad ? (
          <>
            <Skeleton width="55%" height={40} />
            <Skeleton width="85%" height={22} />
          </>
        ) : (
          <>
            <p className={`${styles.total} amount`}>
              <CountUp value={data.total} format={formatCents} />
            </p>
            <p className={styles.change}>{change}</p>
            {data.outCents > 0 && (
              <p className={styles.outOfTotals}>{fill(copy.home.outOfTotals, { importo: formatCents(data.outCents) })}</p>
            )}
          </>
        )}
      </section>

      {status === 'error' && expenses.length === 0 ? (
        <p className={styles.note}>
          {copy.analysis.loadFailed}{' '}
          <button type="button" className={styles.linkButton} onClick={retry}>
            {copy.analysis.retry}
          </button>
        </p>
      ) : allHidden ? (
        <EmptyState
          icon={<FunnelSimpleIcon size={48} weight="duotone" />}
          title={copy.analysis.allHiddenTitle}
          line={copy.analysis.allHidden}
          action={
            <Button onClick={() => setPrefs((p) => ({ ...p, hidden: [] }))}>{copy.analysis.showAll}</Button>
          }
        />
      ) : firstLoad ? (
        <section className={styles.card}>
          <Skeleton width="100%" height={240} />
        </section>
      ) : (
        <>
          <div className={styles.kinds} role="group" aria-label={copy.analysis.chartType}>
            {CHART_KINDS.map((kind) => {
              const KindIcon = CHART_ICONS[kind]
              return (
                <button
                  key={kind}
                  type="button"
                  className={styles.kind}
                  aria-pressed={prefs.chart === kind}
                  onClick={() => setChart(kind)}
                >
                  <KindIcon size={20} weight={prefs.chart === kind ? 'fill' : 'regular'} aria-hidden="true" />
                  <span>{copy.analysis.chartTypes[kind]}</span>
                </button>
              )
            })}
          </div>

          {parent && parentId && (
            <nav className={styles.path} aria-label={copy.analysis.path}>
              <Button variant="soft" className={styles.back} onClick={levelParam.close}>
                <ArrowLeftIcon size={18} weight="bold" aria-hidden="true" />
                {copy.analysis.back}
              </Button>
              <span className={styles.crumbs}>
                <button type="button" className={styles.linkButton} onClick={levelParam.close}>
                  {copy.analysis.all}
                </button>
                <CaretRightIcon size={14} aria-hidden="true" />
                <strong aria-current="page">{parent.name}</strong>
              </span>
            </nav>
          )}

          {data.slices.length === 0 ? (
            <EmptyState icon={<ChartDonutIcon size={48} weight="duotone" />} title={copy.analysis.emptyTitle} line={emptyLine} />
          ) : (
            <>
              <section className={`${styles.card} ${loading ? styles.stale : ''}`} aria-busy={loading}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={`${parentId ?? 'all'}-${prefs.chart}`}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {chart()}
                  </motion.div>
                </AnimatePresence>
              </section>

              <section className={styles.card} aria-labelledby="analysis-legend">
                <div className={styles.legendHeader}>
                  <h2 id="analysis-legend" className={styles.heading}>
                    {copy.analysis.legend}
                  </h2>
                  <span className={styles.hint}>{copy.analysis.legendHint}</span>
                </div>
                <Legend
                  slices={data.slices}
                  folded={prefs.chart === 'donut' || prefs.chart === 'stacked' ? data.folded : new Set()}
                  onOpen={openMovements}
                />
              </section>
            </>
          )}
        </>
      )}

      <AnimatePresence>
        {filterSheet.current && (
          <CategoryFilterSheet
            hidden={hidden}
            onChange={(next) => setPrefs((p) => ({ ...p, hidden: [...next] }))}
            onClose={filterSheet.close}
          />
        )}
      </AnimatePresence>
    </Screen>
  )
}
