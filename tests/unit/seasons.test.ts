import { describe, expect, it } from 'vitest'
import { copy } from '../../src/copy/it'
import { parseLocalDay } from '../../scripts/instance'
import { readLocalDay, specialDay } from '../../src/insights/localDay'
import { blackFriday, easterSunday, mothersDay, seasonOf } from '../../src/insights/seasons'

describe('special days', () => {
  it('knows the fixed ones', () => {
    expect(seasonOf('2026-12-25')).toBe('natale')
    expect(seasonOf('2026-09-29')).toBe('sanMichele')
    expect(seasonOf('2026-09-30')).toBe('scadenza730')
    expect(seasonOf('2026-10-10')).toBeNull()
  })

  it('computes Easter, Pasquetta, Carnevale and Black Friday', () => {
    expect(easterSunday(2026)).toBe('2026-04-05')
    expect(easterSunday(2027)).toBe('2027-03-28')
    expect(easterSunday(2025)).toBe('2025-04-20')
    expect(seasonOf('2026-04-06')).toBe('pasqua')
    expect(seasonOf('2026-02-17')).toBe('carnevale')
    expect(blackFriday(2026)).toBe('2026-11-27')
    expect(blackFriday(2025)).toBe('2025-11-28')
    expect(seasonOf('2026-11-27')).toBe('blackFriday')
  })

  it('follows Easter for the Ash Wednesday, the day after Carnevale', () => {
    expect(['2026-02-18', '2027-02-10', '2028-03-01'].map((d) => seasonOf(d))).toEqual(['ceneri', 'ceneri', 'ceneri'])
    expect(seasonOf('2027-02-18')).toBeNull()
  })

  it('prepares for Santa Lucia in the three days before', () => {
    const days = ['2026-12-09', '2026-12-10', '2026-12-12', '2026-12-13', '2026-12-14']
    expect(days.map((d) => seasonOf(d))).toEqual([
      null,
      'santaLucia',
      'santaLucia',
      'santaLuciaPassata',
      null,
    ])
  })

  it('finds the second Sunday of May', () => {
    expect([2026, 2027, 2028, 2033].map(mothersDay)).toEqual(['2026-05-10', '2027-05-09', '2028-05-14', '2033-05-08'])
    expect(seasonOf('2027-05-09')).toBe('festaMamma')
  })

  it('moves IMU and the first day of school from the weekend to Monday', () => {
    const on = (d: string) => seasonOf(d)
    expect(['2027-06-16', '2027-12-16', '2027-09-15'].map(on)).toEqual(['imu', 'imu', 'scuola'])
    // 16/12/2028 is a Saturday, 15/9/2030 a Sunday.
    expect(['2028-12-16', '2028-12-18', '2030-09-15', '2030-09-16'].map(on)).toEqual([null, 'imu', null, 'scuola'])
  })

  it('lets Easter win over the first of April', () => {
    expect(seasonOf('2027-04-01')).toBe('pesceAprile')
    expect(easterSunday(2029)).toBe('2029-04-01')
    expect(seasonOf('2029-04-01')).toBe('pasqua')
  })

  it('has greetings with the name and save lines for every day', () => {
    for (const [key, texts] of Object.entries(copy.seasons)) {
      expect(texts.greeting.length, key).toBeGreaterThan(0)
      expect(texts.saved.length, key).toBeGreaterThan(0)
      for (const line of texts.greeting) expect(line, key).toContain('{nome}')
    }
  })
})

describe('the local patron (FESTA_LOCALE)', () => {
  const local = parseLocalDay("07/12\r\n\r\nBuon Sant'Ambrogio, {nome}!\nSegnata. Panettone compreso?\n")

  it('reads the date, the greetings (with {nome}) and the lines after saving', () => {
    expect(local).toEqual({
      day: '12-07',
      greeting: ["Buon Sant'Ambrogio, {nome}!"],
      saved: ['Segnata. Panettone compreso?'],
    })
    expect(parseLocalDay('')).toBeNull()
    expect(parseLocalDay('9/2\nCiao {nome}\nFatto')?.day).toBe('02-09')
  })

  it.each(['Ciao {nome}\nFatto', '31/06\nCiao {nome}\nFatto', '07/13\nCiao {nome}\nFatto'])('refuses the date of %j', (text) => {
    expect(() => parseLocalDay(text)).toThrow(/data/)
  })

  it('wants both kinds of lines', () => {
    expect(() => parseLocalDay('07/12\nCiao {nome}')).toThrow(/almeno una riga/)
    expect(() => parseLocalDay('07/12\nFatto')).toThrow(/almeno una riga/)
  })

  it('wins over the other special days and leaves them alone', () => {
    expect(specialDay('2026-12-07', local)?.saved).toEqual(['Segnata. Panettone compreso?'])
    expect(specialDay('2026-12-07', null)).toBeNull()
    expect(specialDay('2026-12-25', local)).toBe(copy.seasons.natale)
    expect(specialDay('2026-12-25', { ...local!, day: '12-25' })?.saved).toEqual(local!.saved)
  })

  it('survives the trip through the .env file', () => {
    const texts = { day: '12-07', greeting: ['«{nome}» # "$HOME" \'x\''], saved: ['100% è'] }
    expect(readLocalDay(encodeURIComponent(JSON.stringify(texts)))).toEqual(texts)
    expect(readLocalDay('')).toBeNull()
  })
})
