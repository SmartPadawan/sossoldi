import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CATEGORY_COLORS } from '../../src/categories/palette.ts'
import { copy } from '../../src/copy/it.ts'
import { buildColors, contrast, FIXED, mix, shade, toHex, toLch, type Colors } from '../../src/theme/palette.ts'
import { colorsOf, lookOf, parseChoice } from '../../src/theme/skin.ts'
import { ACCENT_COLORS, BASE_COLORS, onlyTheme, skinOf, SKINS, type Skin } from '../../src/theme/skins.ts'

const tokens = readFileSync('src/styles/tokens.css', 'utf8')
const darkAt = tokens.indexOf(":root[data-theme='dark']")
const blocks = { light: tokens.slice(0, darkAt), dark: tokens.slice(darkAt) }
const THEMES = ['light', 'dark'] as const
const themesOf = (skin: Skin) => THEMES.filter((theme) => skin[theme])

/** Colors nobody should pick, but the eyedropper offers. */
const HARD = ['#ffffff', '#000000', '#ffff00', '#00ff00', '#ff0000', '#0000ff', '#808080']

/** Every pair of colors that meets in the app: [text or shape, background, contrast needed]. */
function pairs(c: Colors): [string, string, string, number][] {
  const list: [string, string, number][] = []
  for (const page of ['--bg', '--surface', '--surface-2']) {
    for (const text of ['--text', '--text-muted', '--primary', '--danger', '--success']) list.push([text, page, 4.5])
    list.push(['--warning-strong', page, 3])
    for (const { key } of CATEGORY_COLORS) list.push([`--cat-${key}`, page, 3])
  }
  list.push(['--text', '--soft', 4.5], ['--bg', '--text', 4.5])
  list.push(['--on-primary', '--primary', 4.5], ['--on-accent', '--accent', 4.5])
  for (const fill of ['--primary', '--danger', '--warning-strong']) list.push([fill, '--track', 3])
  const color = (name: string) => c[name as keyof Colors]
  return list.map(([a, b, min]) => [`${a} on ${b}`, color(a), color(b), min])
}

describe('skins', () => {
  it('has the classic look, six more and eight for one theme only, each with a name and a hint', () => {
    expect(SKINS).toHaveLength(15)
    expect(SKINS.map((s) => s.id)).toEqual(Object.keys(copy.skins.names))
    expect(SKINS.map((s) => s.id)).toEqual(Object.keys(copy.skins.hints))
    expect([...Object.keys(BASE_COLORS), ...Object.keys(ACCENT_COLORS)]).toEqual(Object.keys(copy.skins.colorNames))
    expect(SKINS.map(onlyTheme).filter(Boolean)).toEqual([...Array(4).fill('dark'), ...Array(4).fill('light')])
    const css = readFileSync('src/styles/skins.css', 'utf8')
    for (const { id } of SKINS.slice(1)) expect(css).toContain(`[data-skin='${id}'][data-skin]`)
  })

  it('starts from the same fixed colors as tokens.css', () => {
    for (const theme of THEMES) {
      for (const [name, hex] of Object.entries(FIXED[theme])) {
        expect(blocks[theme].match(new RegExp(`--${name}: (#[0-9a-f]{6})`))?.[1], `${theme} --${name}`).toBe(hex)
      }
    }
  })

  for (const skin of SKINS) {
    it(`${skin.id}: readable with every base and accent, light and dark`, () => {
      const bases = [skin.base, ...Object.values(BASE_COLORS), ...HARD]
      const accents = [skin.accent, ...Object.values(ACCENT_COLORS), ...HARD]
      for (const theme of themesOf(skin)) {
        for (const [i, base] of bases.entries()) {
          for (const accent of i === 0 ? accents : [skin.accent]) {
            const colors = buildColors(skin, { base, accent }, theme)
            const where = `${theme} ${base} ${accent}`
            for (const [pair, a, b, min] of pairs(colors)) {
              expect(contrast(a, b), `${where}: ${pair}`).toBeGreaterThanOrEqual(min)
            }
            const washed = mix(base, colors['--bg'], skin[theme]?.wash ?? 0)
            for (const text of ['--text', '--text-muted', '--primary'] as const) {
              for (const drawing of skin[theme]?.wash ? [washed, colors['--accent-wash']] : []) {
                expect(contrast(colors[text], drawing), `${where}: ${text} on ${drawing}`).toBeGreaterThanOrEqual(4.5)
              }
            }
            for (const { key } of CATEGORY_COLORS) {
              const behind = shade(colors[`--cat-${key}`], theme === 'dark' ? 100 : 80)
              expect(contrast(colors['--surface'], behind), `${where}: avatar ${key}`).toBeGreaterThanOrEqual(4.5)
            }
          }
        }
      }
    })
  }

  it('keeps the two colors as they are when they can be read', () => {
    for (const skin of SKINS) {
      const colors = buildColors(skin, skin, onlyTheme(skin) ?? 'light')
      expect(colors['--accent'], skin.id).toBe(skin.accent)
      expect(colors['--primary'], skin.id).toBe(skin.base)
    }
  })

  it('goes from hex to OKLCH and back', () => {
    for (const hex of ['#007991', '#e9d985', '#ffffff', '#000000', '#5a3fb5']) expect(toHex(toLch(hex))).toBe(hex)
  })
})

describe('the choice kept on the phone', () => {
  it('is the app as it comes when nothing was chosen, or what is saved makes no sense', () => {
    for (const raw of [
      null,
      '{}',
      'boh',
      '{"skin":"sconosciuta"}',
      '{"colors":{"classica":{"base":"red","accent":1}}}',
    ]) {
      expect(parseChoice(raw)).toEqual({ skin: 'classica', colors: {} })
      expect(lookOf(parseChoice(raw))).toBeNull()
    }
  })

  it('brings its own theme along when the skin has one only', () => {
    expect(lookOf({ skin: 'moka', colors: {} })?.only).toBeNull()
    const neon = lookOf({ skin: 'neon', colors: {} })
    expect(neon?.only).toBe('dark')
    expect(neon?.bar.light).toBe(neon?.bar.dark)
    expect(onlyTheme(skinOf('blueprint'))).toBe('light')
  })

  it('remembers the colors of each skin', () => {
    const choice = parseChoice('{"skin":"moka","colors":{"moka":{"base":"#2F6B3C","accent":"#f7a6c1"}}}')
    expect(colorsOf(choice, 'moka')).toEqual({ base: '#2f6b3c', accent: '#f7a6c1' })
    expect(colorsOf(choice, 'lido').base).toBe('#b8470f')
    const look = lookOf(choice)
    expect(look?.skin).toBe('moka')
    expect(look?.css).toContain('--primary:#2f6b3c')
    expect(look?.css).not.toContain('NaN')
  })
})
