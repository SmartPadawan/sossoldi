import { copy } from '../copy/it'
import type { Ymd } from '../lib/dates'
import type { DayTexts, LocalDay } from './localDay.types'
import { seasonOf } from './seasons'

export function readLocalDay(value: string | undefined): LocalDay | null {
  return value ? (JSON.parse(decodeURIComponent(value)) as LocalDay) : null
}

const LOCAL_DAY = readLocalDay(import.meta.env.VITE_LOCAL_DAY)

/** The texts of a special day, or null on ordinary ones. The local day wins. */
export function specialDay(today: Ymd, local = LOCAL_DAY): DayTexts | null {
  if (local && today.slice(5) === local.day) return local
  const season = seasonOf(today)
  return season && copy.seasons[season]
}
