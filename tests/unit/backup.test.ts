import { describe, expect, it } from 'vitest'
import { backupFileName, backupsToDelete, driveBackupDue } from '../../src/backup/format.ts'
import { nextReminder, reminderDue } from '../../src/backup/reminder.ts'
import { addDaysYmd } from '../../src/lib/dates.ts'

describe('copies on Drive', () => {
  /** One a week, ending on a day. */
  const weekly = (last: string, count: number) =>
    Array.from({ length: count }, (_, i) => backupFileName(addDaysYmd(last, -7 * i)))

  it('makes one when the last is a week old, or there is none', () => {
    expect(driveBackupDue(null, '2026-12-24')).toBe(true)
    expect(driveBackupDue('2026-12-18', '2026-12-24')).toBe(false)
    expect(driveBackupDue('2026-12-17', '2026-12-24')).toBe(true)
    // Across the change to summer time.
    expect(driveBackupDue('2026-03-26', '2026-04-02')).toBe(true)
  })

  it('keeps the latest eight', () => {
    expect(backupsToDelete(weekly('2026-12-24', 8))).toEqual([])
  })

  it('keeps one a month for a year, and bins the rest', () => {
    const names = weekly('2026-12-24', 104)
    const gone = new Set(backupsToDelete(names))
    const kept = names.filter((n) => !gone.has(n))
    expect(kept.slice(0, 8)).toEqual(names.slice(0, 8))
    const months = kept.map((n) => n.slice(16, 23))
    expect(new Set(months).size).toBe(12)
    expect(kept.length).toBeLessThanOrEqual(8 + 12)
    // The last one of the month.
    expect(kept).toContain(backupFileName('2026-08-27'))
    expect(gone.has(backupFileName('2026-08-20'))).toBe(true)
  })

  it('never touches files that are not backups', () => {
    const others = ['foto.jpg', 'sossoldi-backup-vecchio.json', 'sossoldi-backup-2020-01-01 (1).json']
    expect(backupsToDelete([...others, ...weekly('2026-12-24', 60)]).filter((n) => others.includes(n))).toEqual([])
  })
})

describe('reminder of the file', () => {
  const at = (day: string) => new Date(`${day}T12:00:00+01:00`)
  const base = { drive: false, reminderDays: 10, reminderSince: at('2026-12-01'), lastManualAt: null }

  it('counts from the last file or from when it was turned on, whichever is later', () => {
    expect(nextReminder(base)).toBe('2026-12-11')
    expect(nextReminder({ ...base, lastManualAt: at('2026-12-05') })).toBe('2026-12-15')
    expect(nextReminder({ ...base, lastManualAt: at('2026-11-05') })).toBe('2026-12-11')
    expect(nextReminder({ ...base, reminderDays: null })).toBeNull()
  })

  it('is due from that day, unless put off', () => {
    expect(reminderDue(base, '2026-12-10', null)).toBe(false)
    expect(reminderDue(base, '2026-12-11', null)).toBe(true)
    expect(reminderDue(base, '2026-12-11', '2026-12-14')).toBe(false)
    expect(reminderDue(base, '2026-12-14', '2026-12-14')).toBe(true)
    expect(reminderDue({ ...base, reminderDays: null }, '2030-01-01', null)).toBe(false)
  })
})
