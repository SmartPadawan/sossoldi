import { describe, expect, it } from 'vitest'
import { parseBackup } from '../../src/data/restorePlan'
import { backupContent, saveBackup, wantsBackup } from './backup'
import type { Doc } from './firestore'
import { Timestamp, type Plain } from './values'

const doc = (path: string, data: { [key: string]: Plain }): Doc => ({
  id: path.split('/').pop() ?? '',
  path,
  data,
  updateTime: '',
})

function database(docs: Doc[]) {
  return {
    get: (path: string) => docs.find((d) => d.path === path) ?? null,
    list: (path: string) => docs.filter((d) => d.path.slice(0, d.path.lastIndexOf('/')) === path),
  }
}

/** A Drive folder with these files; `binned` lists what is thrown away. */
function folder(names: string[]) {
  const binned: string[] = []
  const contents: Record<string, string> = {}
  const file = (name: string, tag = name) => ({
    getName: () => name,
    isTrashed: () => false,
    setTrashed: () => void binned.push(tag),
    getUrl: () => `https://drive/${name}`,
  })
  const files = names.map((n) => file(n))
  return {
    binned,
    contents,
    drive: {
      getFiles: () => {
        const queue = [...files]
        return { hasNext: () => queue.length > 0, next: () => queue.shift() }
      },
      createFile: (name: string, text: string) => {
        contents[name] = text
        return file(name, `new ${name}`)
      },
    } as unknown as GoogleAppsScript.Drive.Folder,
  }
}

const NOW = new Date('2026-12-24T04:00:00Z')

describe('weekly backup on Drive', () => {
  it('writes the file the app restores', () => {
    const fs = database([
      doc('households/casa/categories/generali', { name: 'Generali' }),
      doc('households/casa/expenses/e1', {
        title: 'Pane',
        amountCents: 250,
        createdAt: new Timestamp('2026-12-20T10:00:00.123456Z'),
        receipt: { path: 'x', uploadedAt: new Timestamp('2026-12-20T10:00:00Z') },
      }),
      doc('households/casa/importRules/bar', { key: 'bar' }),
      doc('households/amici/expenses/e2', { title: 'Altrui' }),
    ])
    const content = backupContent(fs, 'households/casa', NOW)
    expect(content.expenses).toBe(1)
    const file = parseBackup(content.text)
    expect(file.exportedAt).toBe('2026-12-24T04:00:00.000Z')
    expect(file.expenses).toEqual([
      {
        id: 'e1',
        title: 'Pane',
        amountCents: 250,
        createdAt: '2026-12-20T10:00:00.123Z',
        receipt: { path: 'x', uploadedAt: '2026-12-20T10:00:00.000Z' },
      },
    ])
    expect(file.importRules).toEqual([{ id: 'bar', key: 'bar' }])
  })

  it('refuses to save an empty copy', () => {
    expect(() => backupContent(database([]), 'households/casa', NOW)).toThrow(/vuoto/)
  })

  it('only for the houses that asked, once a week', () => {
    const wants = (drive: boolean | null, day: string | null, force = false) =>
      wantsBackup(
        database([
          ...(drive === null ? [] : [doc('households/casa/settings/backup', { drive })]),
          ...(day ? [doc('households/casa/meta/reports', { backup: { day } })] : []),
        ]),
        'households/casa',
        '2026-12-24',
        force,
      )
    expect(wants(null, null)).toBe(false)
    expect(wants(false, null, true)).toBe(false)
    expect(wants(true, null)).toBe(true)
    expect(wants(true, '2026-12-20')).toBe(false)
    expect(wants(true, '2026-12-20', true)).toBe(true)
    expect(wants(true, '2026-12-17')).toBe(true)
  })

  it('replaces the one of the same day and bins the old ones, nothing else', () => {
    const old = ['sossoldi-backup-2024-01-10.json', 'sossoldi-backup-2024-01-03.json']
    const recent = Array.from(
      { length: 12 },
      (_, i) => `sossoldi-backup-2026-${String(12 - i).padStart(2, '0')}-01.json`,
    )
    const { drive, binned, contents } = folder(['nota.txt', 'sossoldi-backup-2026-12-24.json', ...recent, ...old])
    expect(saveBackup(drive, '2026-12-24', { text: '{}', expenses: 0 })).toBe(
      'https://drive/sossoldi-backup-2026-12-24.json',
    )
    expect(contents).toEqual({ 'sossoldi-backup-2026-12-24.json': '{}' })
    expect(binned.sort()).toEqual([...old, 'sossoldi-backup-2026-12-24.json'].sort())
  })
})
