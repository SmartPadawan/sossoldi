/**
 * Download link of a Google Sheets report as an Excel or PDF file. Works for
 * whoever can open the report (its folder is shared with the house). null
 * when the link is not a spreadsheet's.
 */
export function sheetExportUrl(url: string, format: 'xlsx' | 'pdf'): string | null {
  const match = url.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]+)/)
  return match ? `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=${format}` : null
}
