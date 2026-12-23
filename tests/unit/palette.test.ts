import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CATEGORY_COLORS } from '../../src/categories/palette.ts'

const css = readFileSync('src/styles/tokens.css', 'utf8')
const darkBlock = css.slice(css.indexOf(":root[data-theme='dark']"))
const lightBlock = css.slice(0, css.indexOf(":root[data-theme='dark']"))

function token(block: string, name: string): string {
  const match = block.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!match) throw new Error(`--${name} not found`)
  return match[1]
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Same as CSS `color-mix(in srgb, <hex> <pct>%, #000)`. */
function darken(hex: string, pct: number): string {
  const channels = [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) * pct) / 100))
  return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

function percent(block: string, name: string): number {
  const match = block.match(new RegExp(`--${name}:\\s*(\\d+)%`))
  if (!match) throw new Error(`--${name} not found`)
  return Number(match[1])
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('category palette', () => {
  it('has 12 colors', () => {
    expect(CATEGORY_COLORS).toHaveLength(12)
  })

  for (const [theme, block] of [
    ['light', lightBlock],
    ['dark', darkBlock],
  ] as const) {
    it(`has at least 3:1 contrast with the surfaces in the ${theme} theme`, () => {
      const surfaces = [token(block, 'surface'), token(block, 'surface-2')]
      for (const { key } of CATEGORY_COLORS) {
        for (const surface of surfaces) {
          expect(contrast(token(block, `cat-${key}`), surface), `${key} on ${surface}`).toBeGreaterThanOrEqual(3)
        }
      }
    })

    it(`keeps member avatar initials readable (4.5:1) in the ${theme} theme`, () => {
      const initial = token(block, 'surface')
      const shade = percent(block, 'avatar-shade')
      for (const { key } of CATEGORY_COLORS) {
        const background = darken(token(block, `cat-${key}`), shade)
        expect(contrast(initial, background), `avatar ${key}`).toBeGreaterThanOrEqual(4.5)
      }
    })

    it(`has budget fills at 3:1 against the meter track in the ${theme} theme`, () => {
      const track = token(block, 'track')
      for (const fill of ['primary', 'warning-strong', 'danger']) {
        expect(contrast(token(block, fill), track), `${fill} on track`).toBeGreaterThanOrEqual(3)
      }
    })
  }
})
