import { BALANCE_START_YEAR } from '../../src/balance/bilancio'
import { fill } from '../../src/copy/it'
import { reports } from '../../src/copy/reports'
import { backupContent, saveBackup, wantsBackup } from './backup'
import { currentHouse, household, scriptVersion, setHousehold, type House } from './config'
import { backupFolder, copyReceipts, rootFolder, spreadsheetIn, yearFolder } from './drive'
import type { Firestore } from './firestore'
import { firestore, myEmail, todayRome } from './gas'
import { toBalances, toCategory, toEvent, toExpense, toMember, type Expense } from './model'
import { generateOccurrences } from './recurring'
import {
  monthlyFileName,
  monthlyReport,
  monthPeriod,
  previousMonth,
  yearlyFileName,
  yearlyReport,
  type DetailRow,
  type Lookup,
  type YearBalances,
} from './report'
import { renderMonthly, renderYearly } from './sheets'
import { Timestamp, type Plain } from './values'

/**
 * Entry points (exposed as top-level functions by scripts/build-apps-script.mjs):
 * dailyJob, monthlyJob, runMonthlyReport, runYearlyReport, recuperaReport,
 * eseguiBackup, installaTrigger, verificaAccesso.
 */

type Job = keyof typeof reports.jobs

/** The current house's status document, read by the app (Altro › Report). */
function meta(): string {
  return `${household()}/meta/reports`
}

/**
 * The houses opened in the app (households/{id}), the owner's first: the one
 * of the account running the script or, if it isn't in any, "casa".
 */
export function listHouses(fs: Pick<Firestore, 'list'>, runner: string): House[] {
  const houses = fs.list('households').map((doc) => ({
    id: doc.id,
    emails: fs.list(`households/${doc.id}/members`).map((m) => String(m.data.email ?? '').toLowerCase()),
  }))
  if (houses.length === 0) throw new Error(reports.noHouses)
  const owner =
    houses.find((h) => h.emails.includes(runner.toLowerCase())) ?? houses.find((h) => h.id === 'casa') ?? houses[0]
  return [owner, ...houses.filter((h) => h !== owner)].map((h) => ({ ...h, owner: h === owner }))
}

/**
 * Runs a task once per house, in the house's own data and Drive folder.
 * Returns what each house's task returned.
 */
function eachHouse<T>(task: () => T): T[] {
  const results: T[] = []
  for (const house of listHouses(firestore(), myEmail())) {
    setHousehold(house)
    results.push(task())
  }
  return results
}

/** The name of a job in logs and emails ("report mensile (amici)"). */
function jobName(job: Job): string {
  const lavoro = reports.jobs[job]
  return currentHouse().owner ? lavoro : fill(reports.jobOfHouse, { lavoro, casa: currentHouse().id })
}

function now(): Timestamp {
  return new Timestamp(new Date().toISOString())
}

function lookup(fs: Firestore): Lookup {
  return {
    categories: fs.list(`${household()}/categories`).map(toCategory),
    members: fs.list(`${household()}/members`).map(toMember),
    events: fs.list(`${household()}/events`).map(toEvent),
  }
}

function expensesBetween(fs: Firestore, from: string, to: string): Expense[] {
  return fs.rangeQuery(household(), 'expenses', 'date', from, to).map(toExpense)
}

/**
 * Who occurrences look "inserted by": the member whose account runs the
 * script, or (in another house) the house's first member.
 */
function scriptAuthor(fs: Firestore): string {
  const email = myEmail().toLowerCase()
  const members = fs.list(`${household()}/members`)
  const me = members.find((m) => String(m.data.email ?? '').toLowerCase() === email)
  return me?.id ?? members[0]?.id ?? 'apps-script'
}

/** Runs a job; on failure records it in meta/reports and emails the owner. */
function run<T>(job: Job, work: (fs: Firestore) => T): T | undefined {
  const fs = firestore()
  try {
    const result = work(fs)
    // Only its own error: another job's stays until that one works again.
    const lastError = fs.get(meta())?.data.lastError as { job?: Plain } | null | undefined
    fs.merge(meta(), {
      ...(lastError?.job === job ? { lastError: null } : {}),
      canBackup: true,
      scriptVersion: scriptVersion(),
      updatedAt: now(),
    })
    return result
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`${currentHouse().id}: ${job} failed`, error)
    try {
      fs.merge(meta(), { lastError: { job, message: message.slice(0, 1000), at: now() }, updatedAt: now() })
    } catch (metaError) {
      console.error('Could not record the error', metaError)
    }
    const lavoro = jobName(job)
    MailApp.sendEmail(
      myEmail(),
      fill(reports.errorSubject, { lavoro }),
      fill(reports.errorBody, { lavoro, errore: message }),
    )
    return undefined
  }
}

function generateToday(fs: Firestore) {
  const result = generateOccurrences(fs, todayRome(), scriptAuthor(fs))
  fs.merge(meta(), { recurring: { ranAt: now(), confirmed: result.confirmed, pending: result.pending } })
  console.log(`${currentHouse().id} – occorrenze create: ${result.confirmed} confermate, ${result.pending} da confermare`)
  return result
}

/** Receipt links for detail rows spanning several months. */
function receiptLinks(rows: DetailRow[]): Map<string, string> {
  const links = new Map<string, string>()
  const byMonth = new Map<string, DetailRow[]>()
  for (const row of rows) {
    const key = row.date.slice(0, 7)
    byMonth.set(key, [...(byMonth.get(key) ?? []), row])
  }
  for (const [key, list] of byMonth) {
    for (const [id, url] of copyReceipts(list, Number(key.slice(0, 4)), Number(key.slice(5, 7)))) links.set(id, url)
  }
  return links
}

function monthly(fs: Firestore, year: number, month: number) {
  const period = monthPeriod(year, month)
  const prev = previousMonth(year, month)
  const previous = monthPeriod(prev.year, prev.month)
  const lastYear = monthPeriod(year - 1, month)
  const report = monthlyReport(
    {
      year,
      month,
      current: expensesBetween(fs, period.from, period.to),
      previous: expensesBetween(fs, previous.from, previous.to),
      lastYear: expensesBetween(fs, lastYear.from, lastYear.to),
    },
    lookup(fs),
  )
  const links = copyReceipts(report.detail, year, month)
  const spreadsheet = spreadsheetIn(yearFolder(year), monthlyFileName(year, month))
  renderMonthly(spreadsheet, report, links)
  const data: { [key: string]: Plain } = {
    monthly: {
      period: `${year}-${String(month).padStart(2, '0')}`,
      label: period.label,
      url: spreadsheet.getUrl(),
      generatedAt: now(),
      expenses: report.count,
      receipts: links.size,
    },
    folderUrl: rootFolder().getUrl(),
  }
  fs.merge(meta(), data)
  console.log(`${currentHouse().id} – report ${period.label}: ${spreadsheet.getUrl()}`)
  return spreadsheet.getUrl()
}

/**
 * Balances at 31 December of the year before and of the year (Altro ›
 * Bilancio), and a stamp of their versions: when it changes, the yearly
 * report is out of date (see refreshBilancio).
 */
function yearBalances(fs: Firestore, year: number): YearBalances & { stamp: string } {
  const [start, end] = fs.batchGet([`${household()}/balances/${year - 1}`, `${household()}/balances/${year}`])
  return {
    start: start ? toBalances(start) : null,
    end: end ? toBalances(end) : null,
    stamp: `${start?.updateTime ?? '-'}|${end?.updateTime ?? '-'}`,
  }
}

function lastYear(): number {
  return Number(todayRome().slice(0, 4)) - 1
}

function yearly(fs: Firestore, year: number) {
  const balances = yearBalances(fs, year)
  const report = yearlyReport(
    year,
    expensesBetween(fs, `${year}-01-01`, `${year}-12-31`),
    expensesBetween(fs, `${year - 1}-01-01`, `${year - 1}-12-31`),
    lookup(fs),
    balances,
  )
  const links = receiptLinks(report.detail)
  const spreadsheet = spreadsheetIn(yearFolder(year), yearlyFileName(year))
  renderYearly(spreadsheet, report, links)
  fs.merge(meta(), {
    yearly: {
      period: String(year),
      label: String(year),
      url: spreadsheet.getUrl(),
      generatedAt: now(),
      expenses: report.count,
      receipts: links.size,
    },
    folderUrl: rootFolder().getUrl(),
    // Last year's report: the balances it was built with (see refreshBilancio).
    ...(year === lastYear() ? { bilancio: { year, stamp: balances.stamp } } : {}),
  })
  console.log(`${currentHouse().id} – report annuale ${year}: ${spreadsheet.getUrl()}`)
  return spreadsheet.getUrl()
}

/** The weekly copy on Drive, for the houses that asked for it (Altro › Backup e ripristino). */
function backup(fs: Firestore, force: boolean): string {
  const today = todayRome()
  if (!wantsBackup(fs, household(), today, force)) return ''
  const content = backupContent(fs, household(), new Date())
  const url = saveBackup(backupFolder(), today, content)
  fs.merge(meta(), {
    backup: { at: now(), day: today, url, expenses: content.expenses },
    folderUrl: rootFolder().getUrl(),
  })
  console.log(`${currentHouse().id} – backup di ${content.expenses} spese: ${url}`)
  return url
}

function lastMonth(): { year: number; month: number } {
  const today = todayRome()
  return previousMonth(Number(today.slice(0, 4)), Number(today.slice(5, 7)))
}

/**
 * The balances at 31 December are often written down after the yearly report
 * (built on 1 January): when last year's or the year before's change, the
 * report is rebuilt (same file). Only after the report exists.
 */
function refreshBilancio(fs: Firestore) {
  const year = lastYear()
  if (year < BALANCE_START_YEAR) return
  const seen = fs.get(meta())?.data.bilancio as { year?: unknown; stamp?: unknown } | null | undefined
  if (!seen || seen.year !== year) return
  if (seen.stamp === yearBalances(fs, year).stamp) return
  console.log(`Saldi di fine anno cambiati: rifaccio il report annuale ${year}`)
  yearly(fs, year)
}

// ---- Entry points -------------------------------------------------------------

/** Every day at dawn, for every house: occurrences of recurring expenses due by today, then last year's report if its balances changed, then the weekly backup. */
export function dailyJob(): void {
  eachHouse(() => {
    run('daily', generateToday)
    run('yearly', refreshBilancio)
    run('backup', (fs) => backup(fs, false))
  })
}

/** On the 1st of every month, for every house: last month's report (and on 1 January last year's too). */
export function monthlyJob(): void {
  const { year, month } = lastMonth()
  eachHouse(() => {
    run('daily', generateToday)
    run('monthly', (fs) => monthly(fs, year, month))
    if (month === 12) run('yearly', (fs) => yearly(fs, year))
  })
}

/**
 * A report run by hand, for every house: one failing house doesn't stop
 * the others, then the run fails (the error is in the log and the email).
 * Returns the links of the reports built.
 */
function byHand(job: Job, work: (fs: Firestore) => string): string {
  const urls = eachHouse(() => run(job, work))
  if (urls.some((url) => url === undefined)) throw new Error(reports.byHandFailed)
  return urls.join('\n')
}

/** Builds (or rebuilds) a month's report for every house. Without arguments: last month. */
export function runMonthlyReport(year?: number, month?: number): string {
  const target = year && month ? { year, month } : lastMonth()
  return byHand('monthly', (fs) => monthly(fs, target.year, target.month))
}

/** Builds (or rebuilds) a year's report for every house. Without arguments: last year. */
export function runYearlyReport(year?: number): string {
  const target = year ?? Number(todayRome().slice(0, 4)) - 1
  return byHand('yearly', (fs) => yearly(fs, target))
}

/**
 * For the editor (where functions run without arguments): rebuilds the
 * period written in the script property PERIODO_DA_RECUPERARE, "2026-03"
 * for a month or "2026" for a year.
 */
export function recuperaReport(): string {
  const value = (PropertiesService.getScriptProperties().getProperty('PERIODO_DA_RECUPERARE') ?? '').trim()
  const monthMatch = value.match(/^(\d{4})-(0[1-9]|1[0-2])$/)
  if (monthMatch) return runMonthlyReport(Number(monthMatch[1]), Number(monthMatch[2]))
  if (/^\d{4}$/.test(value)) return runYearlyReport(Number(value))
  throw new Error('Imposta la proprietà PERIODO_DA_RECUPERARE a "AAAA-MM" (un mese) o "AAAA" (un anno).')
}

/** A backup right now, without waiting a week: only for the houses that chose Drive. */
export function eseguiBackup(): string {
  const urls = byHand('backup', (fs) => backup(fs, true))
  if (!urls.trim()) console.log(reports.noBackupWanted)
  return urls
}

/** Run once: installs (again) the scheduled triggers. */
export function installaTrigger(): void {
  for (const trigger of ScriptApp.getProjectTriggers()) ScriptApp.deleteTrigger(trigger)
  ScriptApp.newTrigger('dailyJob').timeBased().everyDays(1).atHour(5).inTimezone('Europe/Rome').create()
  ScriptApp.newTrigger('monthlyJob').timeBased().onMonthDay(1).atHour(3).inTimezone('Europe/Rome').create()
  console.log('Trigger installati: ogni giorno alle 5 (ricorrenti e backup), il 1° del mese alle 3 (report).')
}

/** Checks the access to Firestore, Storage and Drive for every house, and writes what it finds to the log. */
export function verificaAccesso(): void {
  console.log(`Chi esegue lo script: ${myEmail()}`)
  eachHouse(() => checkHouse(firestore()))
}

function checkHouse(fs: Firestore): void {
  const house = currentHouse().id
  const data = lookup(fs)
  console.log(`${house} – Firestore OK: ${data.categories.length} categorie, ${data.members.length} persone`)
  const today = todayRome()
  const recent = expensesBetween(fs, `${today.slice(0, 7)}-01`, today)
  console.log(`${house} – spese di questo mese: ${recent.length}`)
  console.log(`${house} – ricorrenti inserite a nome di: ${scriptAuthor(fs)}`)
  const withReceipt = recent.find((e) => e.receipt)
  if (withReceipt?.receipt) {
    const links = copyReceipts(
      [{ id: withReceipt.id, date: withReceipt.date, title: withReceipt.title || 'scontrino', amountCents: 0, category: '', subcategory: '', note: '', author: '', recurring: false, event: '', receiptPath: withReceipt.receipt.path, outOfTotals: false }],
      Number(withReceipt.date.slice(0, 4)),
      Number(withReceipt.date.slice(5, 7)),
    )
    console.log(`${house} – Storage OK: scontrino copiato su Drive ${links.get(withReceipt.id) ?? '(file non trovato su Storage)'}`)
  } else {
    console.log(`${house} – nessuno scontrino questo mese: Storage non provato.`)
  }
  console.log(`${house} – Drive OK: ${rootFolder().getUrl()}`)
  fs.merge(meta(), { folderUrl: rootFolder().getUrl(), canBackup: true, scriptVersion: scriptVersion(), updatedAt: now() })
}
