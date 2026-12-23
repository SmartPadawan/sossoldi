import { describe, expect, it } from 'vitest'
import { sheetExportUrl } from './sheetExport'

describe('sheetExportUrl', () => {
  it('turns a spreadsheet link into its download link', () => {
    const url = 'https://docs.google.com/spreadsheets/d/1AbC-d_9/edit?usp=drivesdk'
    expect(sheetExportUrl(url, 'xlsx')).toBe('https://docs.google.com/spreadsheets/d/1AbC-d_9/export?format=xlsx')
    expect(sheetExportUrl(url, 'pdf')).toBe('https://docs.google.com/spreadsheets/d/1AbC-d_9/export?format=pdf')
  })

  it('ignores other links', () => {
    expect(sheetExportUrl('https://drive.google.com/drive/folders/abc', 'xlsx')).toBeNull()
    expect(sheetExportUrl('javascript:alert(1)', 'pdf')).toBeNull()
  })
})
