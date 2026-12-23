import { safeLocalStorage } from '../budget/budget'
import { ANALYSIS_PERIODS, type AnalysisPeriod, type Range } from './periods'

export type ChartKind = 'donut' | 'bars' | 'line' | 'stacked'
export const CHART_KINDS: readonly ChartKind[] = ['donut', 'bars', 'line', 'stacked']

/** Remembered on this phone: last period, chart and hidden categories. */
export interface AnalysisPrefs {
  period: AnalysisPeriod
  custom: Range | null
  chart: ChartKind
  hidden: string[]
}

const KEY = 'sossoldi.analysis'
const DEFAULTS: AnalysisPrefs = { period: 'thisMonth', custom: null, chart: 'donut', hidden: [] }

export function loadPrefs(): AnalysisPrefs {
  try {
    const raw = safeLocalStorage()?.getItem(KEY)
    if (!raw) return DEFAULTS
    const data = JSON.parse(raw) as Partial<AnalysisPrefs>
    return {
      period: ANALYSIS_PERIODS.includes(data.period as AnalysisPeriod) ? (data.period as AnalysisPeriod) : 'thisMonth',
      custom:
        data.custom && typeof data.custom.from === 'string' && typeof data.custom.to === 'string' ? data.custom : null,
      chart: CHART_KINDS.includes(data.chart as ChartKind) ? (data.chart as ChartKind) : 'donut',
      hidden: Array.isArray(data.hidden) ? data.hidden.filter((id): id is string => typeof id === 'string') : [],
    }
  } catch {
    return DEFAULTS
  }
}

export function savePrefs(prefs: AnalysisPrefs): void {
  try {
    safeLocalStorage()?.setItem(KEY, JSON.stringify(prefs))
  } catch {
    // Private mode or full storage: preferences just aren't remembered.
  }
}
