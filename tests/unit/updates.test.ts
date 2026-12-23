import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SCRIPT_VERSION, withSettings } from '../../src/reports/script'
import { canUpdate, newerThan, NEWS, UPSTREAM, VERSION } from '../../src/updates/news'

describe('novita.json', () => {
  it('goes from the newest to number 1, without gaps', () => {
    expect(NEWS.map((n) => n.numero)).toEqual(NEWS.map((_, i) => NEWS.length - i))
    expect(VERSION).toBe(NEWS.length)
    for (const n of NEWS) {
      expect(n.data).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(n.punti.length).toBeGreaterThan(0)
    }
  })
})

describe('updates', () => {
  const news = (numero: number) => ({ numero, data: '2027-01-01', titolo: `V${numero}`, punti: ['x'] })

  it('lists only the versions this copy misses, and nothing for unreadable answers', () => {
    expect(newerThan(2, [news(4), news(3), news(2), news(1)]).map((n) => n.numero)).toEqual([4, 3])
    expect(newerThan(4, [news(4)])).toEqual([])
    expect([undefined, null, '404', [{ numero: 'x' }]].map((v) => newerThan(1, v))).toEqual([[], [], [], []])
  })

  it('concerns the owner of a copy: not upstream, not guests', () => {
    expect(canUpdate('casa', 'anna/sossoldi')).toBe(true)
    expect(canUpdate('amici', 'anna/sossoldi')).toBe(false)
    expect(canUpdate('casa', UPSTREAM.toUpperCase())).toBe(false)
    expect(canUpdate('casa', '')).toBe(false)
  })
})

describe('report script to paste', () => {
  const code = readFileSync('apps-script/dist/Codice.js', 'utf8')

  it('carries the version the app knows', () => {
    expect(code).toContain(`var VERSIONE_SCRIPT = '${SCRIPT_VERSION}'`)
  })

  it('gets the settings of the installation, once', () => {
    const filled = withSettings(code, 'mio-progetto', '')
    expect(filled).toContain('var PROGETTO_FIREBASE = "mio-progetto"\nvar ARCHIVIO_FOTO = ""')
    expect(() => withSettings(filled, 'altro', '')).toThrow()
  })
})
