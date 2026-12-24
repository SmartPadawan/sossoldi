import { describe, expect, it } from 'vitest'
import { added, clean, type LogEntry } from '../../src/diagnostics/log.ts'
import { reportText } from '../../src/diagnostics/report.ts'
import type { AppState } from '../../src/diagnostics/state.ts'

describe('error log', () => {
  it('leaves out people, places and names', () => {
    const text = clean(
      `[2026-12-24T10:00:00.000Z]  @firebase/firestore: No document to update:
       projects/casa-rossi-123/databases/(default)/documents/households/casa/importRules/bar-da-mario
       for anna@example.com "Cena da Mario" https://casa-rossi-123.web.app/altro`,
    )
    for (const secret of ['rossi', 'mario', 'Mario', 'anna', '2026']) expect(text).not.toContain(secret)
    expect(text).toContain('households/<casa>/importRules/<id>')
    expect(text).toMatch(/^@firebase\/firestore: No document to update:/)
  })

  it('counts the same thing instead of repeating it, and keeps the latest', () => {
    let log: LogEntry[] = []
    log = added(log, 'a', 1)
    log = added(log, 'b', 2)
    log = added(log, 'a', 3)
    expect(log).toEqual([
      { at: 2, text: 'b', times: 1 },
      { at: 3, text: 'a', times: 2 },
    ])
    for (let i = 0; i < 60; i++) log = added(log, `x${i}`, i)
    expect(log).toHaveLength(40)
    expect(log.at(-1)?.text).toBe('x59')
  })
})

describe('report', () => {
  const at = Date.parse('2026-12-24T10:00:00Z')
  const state: AppState = {
    at,
    version: 7,
    online: true,
    connected: false,
    lastServer: at - 3_600_000,
    waiting: 2,
    refused: 1,
    photos: 0,
    history: { count: 1234, complete: true, syncedAt: at },
    spaceBytes: 5_242_880,
    script: { recurringAt: at, backupAt: null, failedJob: 'monthly', upToDate: false },
    firstHouse: true,
    errors: [{ at, text: 'Write rejected', times: 3 }],
  }
  const device = { agent: 'Android', installed: true, width: 390 }

  it('says everything in plain lines', () => {
    const text = reportText(state, device)
    expect(text).toContain('Versione: 7')
    expect(text).toContain('ultimo contatto 2026-12-24 09:00')
    expect(text).toContain('In attesa: 2; rifiutati: 1; foto: 0')
    expect(text).toContain('Storico: 1234 spese, completo')
    expect(text).toContain('Spazio: 5 MB')
    expect(text).toContain('fallito: monthly')
    expect(text).toContain('×3 Write rejected')
  })

  it('holds even when little can be read', () => {
    const text = reportText(
      { ...state, photos: null, history: null, spaceBytes: null, script: undefined, errors: [] },
      device,
    )
    expect(text).toContain('Storico: non leggibile')
    expect(text).toContain('Script: non si sa')
    expect(text).toContain('Errori: nessuno')
  })
})
