import { fill } from '../../src/copy/it'
import { reports } from '../../src/copy/reports'
import { TIME_ZONE } from './config'
import { nowLabel } from './gas'
import type { Comparison, DetailRow, EventSection, MonthlyReport, OutOfTotals, YearlyReport } from './report'

/** Lays report models out as Google Sheets: formatted, ready to read. */

type Sheet = GoogleAppsScript.Spreadsheet.Sheet
type Spreadsheet = GoogleAppsScript.Spreadsheet.Spreadsheet
type Cell = string | number | Date

// Palette (PROMPT_SOSSOLDI.md §12).
const INDIGO = '#222E50'
const CERULEAN = '#007991'
const SEAGRASS = '#439A86'
const CELADON = '#BCD8C1'
const GOLD = '#E9D985'
const SOFT = '#F1F6F2'
const DANGER = '#B54630'
const CHART_COLORS = [CERULEAN, SEAGRASS, GOLD, '#C4611F', '#7F68D4', '#CC4D78', '#2F7FC4', '#8F7440', '#6F7F2E', '#D0442F', INDIGO]

// Number formats: pattern syntax, shown with the Italian locale (1.234,56 €).
const EURO = '#,##0.00 "€"'
const EURO_SIGNED = '+#,##0.00 "€";-#,##0.00 "€";0.00 "€"'
const PCT = '0.0%'
const PCT_SIGNED = '+0.0%;-0.0%;0.0%'

const NA = reports.na
const cols = reports.columns

function euros(cents: number | null): number | string {
  return cents === null ? NA : cents / 100
}

function pct(value: number | null): number | string {
  return value === null ? NA : value
}

function toDate(ymd: string): Date {
  return new Date(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)))
}

/** Empties the spreadsheet (same file and link) and sets locale and time zone. */
function reset(spreadsheet: Spreadsheet): () => void {
  spreadsheet.setSpreadsheetLocale('it_IT')
  spreadsheet.setSpreadsheetTimeZone(TIME_ZONE)
  const temp = spreadsheet.insertSheet(`_${Date.now()}`)
  for (const sheet of spreadsheet.getSheets()) if (sheet.getSheetId() !== temp.getSheetId()) spreadsheet.deleteSheet(sheet)
  return () => spreadsheet.deleteSheet(temp)
}

function write(sheet: Sheet, row: number, column: number, values: Cell[][]): GoogleAppsScript.Spreadsheet.Range {
  const width = Math.max(...values.map((r) => r.length))
  const padded = values.map((r) => [...r, ...Array.from({ length: width - r.length }, () => '')])
  const range = sheet.getRange(row, column, padded.length, width)
  range.setValues(padded)
  return range
}

function header(range: GoogleAppsScript.Spreadsheet.Range): void {
  range.setBackground(INDIGO).setFontColor('#FFFFFF').setFontWeight('bold').setVerticalAlignment('middle')
}

function title(sheet: Sheet, text: string): void {
  sheet.getRange(1, 1).setValue(text).setFontSize(16).setFontWeight('bold').setFontColor(INDIGO)
  sheet.getRange(2, 1).setValue(fill(reports.generatedAt, { data: nowLabel() })).setFontColor('#5A6480')
}

function comparisonRow(label: string, c: Comparison): Cell[] {
  return [label, euros(c.base), euros(c.diff), pct(c.pct)]
}

/** Summary metrics (label, value[, note]) then the comparison table. */
function summarySheet(
  sheet: Sheet,
  heading: string,
  metrics: [string, number | string, string?][],
  comparisons: [string, Comparison][],
): void {
  title(sheet, heading)
  const metricsRange = write(sheet, 4, 1, metrics.map(([label, value, note]) => [label, value, note ?? '']))
  metricsRange.offset(0, 0, metrics.length, 1).setFontWeight('bold')
  metricsRange.offset(0, 1, metrics.length, 1).setNumberFormat(EURO).setHorizontalAlignment('right')
  const top = 4 + metrics.length + 1
  header(write(sheet, top, 1, [[reports.comparison, reports.base, reports.difference, reports.change]]))
  const rows = write(sheet, top + 1, 1, comparisons.map(([label, c]) => comparisonRow(label, c)))
  rows.offset(0, 1, comparisons.length, 1).setNumberFormat(EURO)
  rows.offset(0, 2, comparisons.length, 1).setNumberFormat(EURO_SIGNED)
  rows.offset(0, 3, comparisons.length, 1).setNumberFormat(PCT_SIGNED)
  rows.offset(0, 1, comparisons.length, 3).setHorizontalAlignment('right')
  sheet.setColumnWidth(1, 300)
  sheet.setColumnWidths(2, 3, 140)
  sheet.setHiddenGridlines(true)
}

/** The expense table (with filters) from `top`: the whole "Dettaglio" sheet, or the bottom of an event sheet. */
function detailSheet(sheet: Sheet, rows: DetailRow[], links: Map<string, string>, top = 1): void {
  const head = [
    cols.date,
    cols.title,
    cols.amount,
    cols.category,
    cols.subcategory,
    cols.note,
    cols.author,
    cols.recurring,
    cols.receipt,
    cols.event,
    cols.outOfTotals,
  ]
  header(write(sheet, top, 1, [head]))
  if (top === 1) sheet.setFrozenRows(1)
  if (rows.length > 0) {
    const body = write(
      sheet,
      top + 1,
      1,
      rows.map((r) => [
        toDate(r.date),
        r.title,
        r.amountCents / 100,
        r.category,
        r.subcategory,
        r.note,
        r.author,
        r.recurring ? reports.yes : reports.no,
        '',
        r.event,
        r.outOfTotals ? reports.yes : '',
      ]),
    )
    body.offset(0, 0, rows.length, 1).setNumberFormat('dd/mm/yyyy')
    body.offset(0, 2, rows.length, 1).setNumberFormat(EURO)
    body.offset(0, 5, rows.length, 1).setWrap(true)
    // Links as rich text (a HYPERLINK formula would depend on the locale's separator).
    const receiptCells = rows.map((r) => {
      const url = links.get(r.id)
      const builder = SpreadsheetApp.newRichTextValue().setText(url ? reports.openReceipt : '')
      return [url ? builder.setLinkUrl(url).build() : builder.build()]
    })
    sheet.getRange(top + 1, 9, rows.length, 1).setRichTextValues(receiptCells)
  }
  sheet.getRange(top, 1, rows.length + 1, head.length).createFilter()
  sheet.setColumnWidth(1, 100)
  sheet.setColumnWidth(2, 220)
  sheet.setColumnWidth(3, 110)
  sheet.setColumnWidths(4, 2, 170)
  sheet.setColumnWidth(6, 240)
  sheet.setColumnWidths(7, 3, 110)
  sheet.setColumnWidth(10, 170)
  sheet.setColumnWidth(11, 120)
}

/** "Fuori dai totali" line of a summary: listed in the detail, not counted above. */
function outOfTotalsMetric(o: OutOfTotals): [string, number | string, string?][] {
  if (o.count === 0) return []
  const note = o.categories.map((c) => `${c.name} ${(c.total / 100).toFixed(2).replace('.', ',')} €`).join(' · ')
  return [[reports.outOfTotals, o.total / 100, note]]
}

/** A sheet name Google accepts: no []*?/\: , at most 100 characters, unique in the file. */
function sheetName(spreadsheet: Spreadsheet, wanted: string): string {
  const base = wanted.replace(/[[\]*?/\\:]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90)
  let name = base
  for (let n = 2; spreadsheet.getSheetByName(name); n += 1) name = `${base} (${n})`
  return name
}

/** One event in the month: total, share of the month, categories, then its expenses. */
function eventSheet(spreadsheet: Spreadsheet, r: MonthlyReport, event: EventSection, links: Map<string, string>): void {
  const sheet = spreadsheet.insertSheet(sheetName(spreadsheet, fill(reports.sheets.event, { nome: event.name })))
  title(sheet, fill(reports.eventTitle, { nome: event.name, periodo: r.period.label }))
  const metrics = write(sheet, 4, 1, [
    [reports.eventTotal, event.total / 100],
    [reports.count, event.count],
    [reports.eventShare, r.total > 0 ? event.total / r.total : NA],
  ])
  metrics.offset(0, 0, 3, 1).setFontWeight('bold')
  metrics.offset(0, 1, 3, 1).setHorizontalAlignment('right')
  sheet.getRange(4, 2).setNumberFormat(EURO)
  sheet.getRange(5, 2).setNumberFormat('0')
  sheet.getRange(6, 2).setNumberFormat(PCT)

  const top = 8
  header(write(sheet, top, 1, [[cols.category, cols.total]]))
  if (event.categories.length > 0) {
    const body = write(sheet, top + 1, 1, event.categories.map((c) => [c.name, c.total / 100]))
    body.offset(0, 1, event.categories.length, 1).setNumberFormat(EURO).setHorizontalAlignment('right')
  }
  detailSheet(sheet, event.detail, links, top + event.categories.length + 3)
  sheet.setColumnWidth(1, 240)
}

function pieChart(sheet: Sheet, range: GoogleAppsScript.Spreadsheet.Range, heading: string, row: number, column: number) {
  sheet.insertChart(
    sheet
      .newChart()
      .setChartType(Charts.ChartType.PIE)
      .addRange(range)
      .setPosition(row, column, 0, 0)
      .setOption('title', heading)
      .setOption('colors', CHART_COLORS)
      .setOption('pieSliceText', 'percentage')
      .setOption('legend', { position: 'right' })
      .setOption('width', 620)
      .setOption('height', 360)
      .build(),
  )
}

function columnChart(sheet: Sheet, range: GoogleAppsScript.Spreadsheet.Range, heading: string, row: number, column: number, colors: string[]) {
  sheet.insertChart(
    sheet
      .newChart()
      .setChartType(Charts.ChartType.COLUMN)
      .addRange(range)
      .setPosition(row, column, 0, 0)
      .setOption('title', heading)
      .setOption('colors', colors)
      .setOption('legend', { position: 'top' })
      .setOption('vAxis', { format: '#,##0 €' })
      .setOption('width', 620)
      .setOption('height', 360)
      .build(),
  )
}

// ---- Monthly ----------------------------------------------------------------

export function renderMonthly(spreadsheet: Spreadsheet, r: MonthlyReport, links: Map<string, string>): void {
  const done = reset(spreadsheet)
  const s = reports.sheets

  const max = r.max
  summarySheet(
    spreadsheet.insertSheet(s.summary),
    fill(reports.monthlyTitle, { periodo: r.period.label }),
    [
      [reports.total, r.total / 100],
      [reports.count, r.count],
      [reports.average, euros(r.average)],
      [
        reports.max,
        euros(max?.amountCents ?? null),
        max ? `${max.title} · ${max.date.slice(8, 10)}/${max.date.slice(5, 7)} · ${max.category}` : '',
      ],
      ...outOfTotalsMetric(r.outOfTotals),
    ],
    [
      [fill(reports.vsPreviousMonth, { periodo: r.previous.label }), r.vsPrevious],
      [fill(reports.vsSameMonthLastYear, { periodo: r.lastYear.label }), r.vsLastYear],
    ],
  )
  // The count is not money.
  spreadsheet.getSheetByName(s.summary)?.getRange(5, 2).setNumberFormat('0')

  // Categories, with their subcategories underneath.
  const cat = spreadsheet.insertSheet(s.categories)
  const head = [
    cols.category,
    cols.subcategory,
    cols.total,
    cols.budget,
    cols.budgetUsed,
    cols.vsPreviousMonth,
    fill(cols.vsSameMonthLastYear, { anno: r.lastYear.year }),
  ]
  header(write(cat, 1, 1, [head]))
  cat.setFrozenRows(1)
  let row = 2
  for (const c of r.categories) {
    const main = write(cat, row, 1, [
      [c.name, '', c.total / 100, c.budget === null ? '—' : c.budget / 100, pct(c.budgetUsed), euros(c.diffPrevious), euros(c.diffLastYear)],
    ])
    main.setFontWeight('bold').setBackground(SOFT)
    if (c.budgetUsed !== null && c.budgetUsed > 1) cat.getRange(row, 5).setFontColor(DANGER)
    row += 1
    if (c.subs.length > 0) {
      write(cat, row, 1, c.subs.map((sub) => ['', sub.name, sub.total / 100, '', '', euros(sub.diffPrevious), euros(sub.diffLastYear)]))
      row += c.subs.length
    }
  }
  const totalRow = write(cat, row, 1, [[reports.totalRow, '', r.total / 100, '', '', euros(r.vsPrevious.diff), euros(r.vsLastYear.diff)]])
  totalRow.setFontWeight('bold').setBackground(CELADON)
  if (row > 1) {
    cat.getRange(2, 3, row - 1, 2).setNumberFormat(EURO)
    cat.getRange(2, 5, row - 1, 1).setNumberFormat(PCT)
    cat.getRange(2, 6, row - 1, 2).setNumberFormat(EURO_SIGNED)
    cat.getRange(2, 3, row - 1, 5).setHorizontalAlignment('right')
  }
  cat.setColumnWidth(1, 200)
  cat.setColumnWidth(2, 200)
  cat.setColumnWidths(3, 5, 125)

  detailSheet(spreadsheet.insertSheet(s.detail), r.detail, links)

  // Charts, drawn from small tables on the same sheet.
  const charts = spreadsheet.insertSheet(s.charts)
  const withSpending = r.categories.filter((c) => c.total > 0)
  if (withSpending.length > 0) {
    const pieRange = write(charts, 1, 1, [[cols.category, cols.total], ...withSpending.map((c) => [c.name, c.total / 100])])
    pieRange.offset(1, 1, withSpending.length, 1).setNumberFormat(EURO)
    header(pieRange.offset(0, 0, 1, 2))
    pieChart(charts, pieRange, reports.charts.byCategory, 1, 6)
  }
  const top = withSpending.length + 3
  const base = (list: 'previous' | 'lastYear', c: MonthlyReport['categories'][number]) => {
    const diff = list === 'previous' ? c.diffPrevious : c.diffLastYear
    return diff === null ? '' : (c.total - diff) / 100
  }
  const compareRange = write(charts, top, 1, [
    [cols.category, r.period.label, r.previous.label, r.lastYear.label],
    ...r.categories.map((c) => [c.name, c.total / 100, base('previous', c), base('lastYear', c)]),
  ])
  header(compareRange.offset(0, 0, 1, 4))
  compareRange.offset(1, 1, r.categories.length, 3).setNumberFormat(EURO)
  columnChart(charts, compareRange, reports.charts.comparison, 20, 6, [CERULEAN, CELADON, GOLD])
  charts.setColumnWidth(1, 180)
  charts.setColumnWidths(2, 3, 130)

  // Events with expenses this month: one sheet each, after the charts.
  for (const event of r.events) eventSheet(spreadsheet, r, event, links)

  done()
  spreadsheet.setActiveSheet(spreadsheet.getSheetByName(s.summary) as Sheet)
}

// ---- Yearly -----------------------------------------------------------------

function taxSheet(spreadsheet: Spreadsheet, r: YearlyReport, links: Map<string, string>): void {
  const sheet = spreadsheet.insertSheet(reports.sheets.tax)
  title(sheet, fill(reports.taxTitle, { anno: r.year }))
  const metrics = write(sheet, 4, 1, [
    [reports.taxTotal, r.tax.total / 100],
    [reports.count, r.tax.count],
    [reports.taxMissing, r.tax.missingReceipts],
  ])
  metrics.offset(0, 0, 3, 1).setFontWeight('bold')
  metrics.offset(0, 1, 3, 1).setHorizontalAlignment('right')
  sheet.getRange(4, 2).setNumberFormat(EURO)
  sheet.getRange(5, 2, 2, 1).setNumberFormat('0')
  if (r.tax.missingReceipts > 0) {
    sheet.getRange(6, 2).setFontColor(DANGER).setFontWeight('bold')
    sheet.getRange(6, 3).setValue(reports.taxMissingNote).setFontColor(DANGER)
  }
  if (r.tax.count === 0) {
    sheet.getRange(8, 1).setValue(reports.taxEmpty)
  } else {
    // One line per kind of deduction (health, bonus mobili…), then every expense.
    const top = 8
    header(write(sheet, top, 1, [[cols.category, cols.total, reports.count]]))
    const n = r.tax.categories.length
    const body = write(sheet, top + 1, 1, r.tax.categories.map((c) => [c.name, c.total / 100, c.count]))
    body.offset(0, 1, n, 1).setNumberFormat(EURO)
    body.offset(0, 1, n, 2).setHorizontalAlignment('right')
    detailSheet(sheet, r.tax.detail, links, top + n + 3)
  }
  sheet.setColumnWidth(1, 240)
}

/** Balances at 31 December, put aside, spent, estimated income ("n/d" where a year end is missing). */
function bilancioSheet(spreadsheet: Spreadsheet, r: YearlyReport): void {
  const b = r.bilancio
  if (!b) return
  const t = reports.bilancio
  const sheet = spreadsheet.insertSheet(reports.sheets.bilancio)
  title(sheet, fill(t.title, { anno: r.year }))
  const result = b.result
  const rows: [string, number | string][] = [
    [fill(t.onAccounts, { anno: r.year - 1 }), euros(b.start)],
    [fill(t.onAccounts, { anno: r.year }), euros(b.end)],
    [fill(t.invested, { anno: r.year - 1 }), euros(b.investedStart)],
    [fill(t.invested, { anno: r.year }), euros(b.investedEnd)],
    [t.saved, result ? result.savedCents / 100 : NA],
    [t.spent, r.total / 100],
    [t.outOfTotals, r.outOfTotals.total / 100],
    [t.income, result ? result.incomeCents / 100 : NA],
    [t.savedShare, pct(result?.savedShare ?? null)],
  ]
  const range = write(sheet, 4, 1, rows)
  range.offset(0, 0, rows.length, 1).setFontWeight('bold')
  range.offset(0, 1, rows.length, 1).setHorizontalAlignment('right').setNumberFormat(EURO)
  range.offset(2, 0, 2, 2).setFontColor('#5A6480')
  range.offset(2, 0, 2, 1).setFontWeight('normal')
  range.offset(4, 1, 1, 1).setNumberFormat(EURO_SIGNED)
  range.offset(8, 1, 1, 1).setNumberFormat(PCT)
  // The estimated income stands out.
  range.offset(7, 0, 1, 2).setBackground(CELADON)
  const notes: string[] = [t.formula, t.scope]
  if (b.end === null) notes.push(fill(t.missingEnd, { anno: r.year }))
  else if (b.start === null) notes.push(fill(t.missingStart, { prima: r.year - 1, dopo: r.year + 1 }))
  write(sheet, 4 + rows.length + 1, 1, notes.map((note) => [note]))
    .setFontColor('#5A6480')
    .setWrap(true)
  sheet.setColumnWidth(1, 420)
  sheet.setColumnWidth(2, 160)
  sheet.setHiddenGridlines(true)
}

export function renderYearly(spreadsheet: Spreadsheet, r: YearlyReport, links: Map<string, string>): void {
  const done = reset(spreadsheet)
  const s = reports.sheets
  const months = reports.months
  const monthCell = (m: { month: number; total: number } | null): [number | string, string] =>
    m ? [m.total / 100, months[m.month - 1]] : [NA, '']

  summarySheet(
    spreadsheet.insertSheet(s.summary),
    fill(reports.yearlyTitle, { anno: r.year }),
    [
      [reports.yearTotal, r.total / 100],
      [reports.count, r.count],
      [reports.monthlyAverage, r.monthlyAverage / 100],
      [reports.maxMonth, ...monthCell(r.maxMonth)],
      [reports.minMonth, ...monthCell(r.minMonth)],
      ...outOfTotalsMetric(r.outOfTotals),
    ],
    [[fill(reports.vsPreviousYear, { anno: r.year - 1 }), r.vsPreviousYear]],
  )
  spreadsheet.getSheetByName(s.summary)?.getRange(5, 2).setNumberFormat('0')
  bilancioSheet(spreadsheet, r)

  // Month × category matrix with row and column totals.
  const matrix = spreadsheet.insertSheet(s.matrix)
  const shortMonths = months.map((m) => m.slice(0, 3))
  header(write(matrix, 1, 1, [[cols.category, ...shortMonths, cols.total]]))
  matrix.setFrozenRows(1)
  matrix.setFrozenColumns(1)
  const n = r.matrix.length
  if (n > 0) {
    write(matrix, 2, 1, r.matrix.map((m) => [m.name, ...m.months.map((v) => v / 100), m.total / 100]))
    matrix.getRange(2, 1, n, 1).setFontWeight('bold')
    // Light heat map on the monthly cells only.
    matrix.setConditionalFormatRules([
      SpreadsheetApp.newConditionalFormatRule()
        .setGradientMinpoint('#FFFFFF')
        .setGradientMaxpoint(CELADON)
        .setRanges([matrix.getRange(2, 2, n, 12)])
        .build(),
    ])
  }
  const totals = write(matrix, n + 2, 1, [[reports.totalRow, ...r.monthTotals.map((v) => v / 100), r.total / 100]])
  totals.setFontWeight('bold').setBackground(CELADON)
  matrix.getRange(2, 14, n + 1, 1).setFontWeight('bold').setBackground(SOFT)
  matrix.getRange(2, 2, n + 1, 13).setNumberFormat(EURO)
  matrix.setColumnWidth(1, 200)
  matrix.setColumnWidths(2, 13, 105)

  // Categories: year total against the yearly budget and the year before.
  const cat = spreadsheet.insertSheet(s.categories)
  header(
    write(cat, 1, 1, [
      [cols.category, cols.total, cols.budgetYear, cols.budgetUsed, fill(cols.vsPreviousYear, { anno: r.year - 1 }), cols.vsPreviousYearPct],
    ]),
  )
  cat.setFrozenRows(1)
  if (r.categories.length > 0) {
    const body = write(
      cat,
      2,
      1,
      r.categories.map((c) => [
        c.name,
        c.total / 100,
        c.budgetYear === null ? '—' : c.budgetYear / 100,
        pct(c.budgetUsed),
        euros(c.vsPreviousYear.diff),
        pct(c.vsPreviousYear.pct),
      ]),
    )
    body.offset(0, 1, r.categories.length, 2).setNumberFormat(EURO)
    body.offset(0, 3, r.categories.length, 1).setNumberFormat(PCT)
    body.offset(0, 4, r.categories.length, 1).setNumberFormat(EURO_SIGNED)
    body.offset(0, 5, r.categories.length, 1).setNumberFormat(PCT_SIGNED)
    body.offset(0, 1, r.categories.length, 5).setHorizontalAlignment('right')
    r.categories.forEach((c, i) => {
      if (c.budgetUsed !== null && c.budgetUsed > 1) cat.getRange(i + 2, 4).setFontColor(DANGER)
    })
  }
  cat.setColumnWidth(1, 200)
  cat.setColumnWidths(2, 5, 130)

  detailSheet(spreadsheet.insertSheet(s.detail), r.detail, links)
  taxSheet(spreadsheet, r, links)

  const charts = spreadsheet.insertSheet(s.charts)
  const trend = write(charts, 1, 1, [[cols.month, cols.total], ...r.monthTotals.map((v, i) => [months[i], v / 100])])
  header(trend.offset(0, 0, 1, 2))
  trend.offset(1, 1, 12, 1).setNumberFormat(EURO)
  columnChart(charts, trend, reports.charts.trend, 1, 5, [CERULEAN])
  const withSpending = r.matrix.filter((m) => m.total > 0)
  if (withSpending.length > 0) {
    const pieRange = write(charts, 16, 1, [[cols.category, cols.total], ...withSpending.map((m) => [m.name, m.total / 100])])
    header(pieRange.offset(0, 0, 1, 2))
    pieRange.offset(1, 1, withSpending.length, 1).setNumberFormat(EURO)
    pieChart(charts, pieRange, reports.charts.byCategory, 20, 5)
  }
  charts.setColumnWidth(1, 180)
  charts.setColumnWidth(2, 130)

  done()
  spreadsheet.setActiveSheet(spreadsheet.getSheetByName(s.summary) as Sheet)
}
