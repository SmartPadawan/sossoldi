import { addDaysYmd, romeYmd, type Ymd } from '../lib/dates'
import type { BackupSettings } from './settings'

/** "Più tardi" on the Home card: quiet on this phone for these days. */
export const SNOOZE_DAYS = 3

/** The day the next reminder is due; null when there is none. */
export function nextReminder(settings: BackupSettings): Ymd | null {
  const { reminderDays, reminderSince, lastManualAt } = settings
  if (reminderDays === null) return null
  const from = [reminderSince, lastManualAt].filter((d): d is Date => d !== null).map((d) => romeYmd(d))
  // Never known when it started (an odd document): now.
  if (from.length === 0) return '2000-01-01'
  return addDaysYmd(from.sort()[from.length - 1], reminderDays)
}

export function reminderDue(settings: BackupSettings, today: Ymd, snoozedUntil: Ymd | null): boolean {
  const next = nextReminder(settings)
  return next !== null && today >= next && (snoozedUntil === null || today >= snoozedUntil)
}
