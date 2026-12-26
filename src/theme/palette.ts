import type { Skin, SkinColors, Theme, Tints } from './skins.ts'

/**
 * From two colors (base and accent) to every color of tokens.css, light and dark.
 * Whatever the two are, text stays readable: a color too close to its background is
 * made darker (or lighter) until it reaches the contrast it needs (WCAG AA).
 */
export type Colors = Record<`--${string}`, string>

interface Lch {
  l: number
  c: number
  h: number
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

function linearOf(hex: string): [number, number, number] {
  const channel = (i: number) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255)
  return [channel(1), channel(3), channel(5)]
}

export function toLch(hex: string): Lch {
  const [r, g, b] = linearOf(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(A, B),
    h: Math.atan2(B, A),
  }
}

/** The closest color a screen can show: same lightness and hue, less vivid if needed. */
export function toHex({ l, c, h }: Lch): string {
  for (let chroma = c; ; chroma = chroma < 0.002 ? 0 : chroma * 0.96) {
    const A = chroma * Math.cos(h)
    const B = chroma * Math.sin(h)
    const L = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3
    const M = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3
    const S = (l - 0.0894841775 * A - 1.291485548 * B) ** 3
    const rgb = [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ]
    if (chroma > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) continue
    const byte = (v: number) => Math.round(toGamma(Math.min(1, Math.max(0, v))) * 255)
    return `#${rgb.map((v) => byte(v).toString(16).padStart(2, '0')).join('')}`
  }
}

function luminance(hex: string): number {
  const [r, g, b] = linearOf(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** The color, moved away from the backgrounds by as little as it takes for `ok`. */
function move(hex: string, toward: 'darker' | 'lighter', ok: (hex: string) => boolean): string {
  if (ok(hex)) return hex
  const lch = toLch(hex)
  const step = toward === 'darker' ? -0.01 : 0.01
  for (let l = lch.l + step; l > 0 && l < 1; l += step) {
    const next = toHex({ ...lch, l })
    if (ok(next)) return next
  }
  return toward === 'darker' ? '#000000' : '#ffffff'
}

function alpha(hex: string, opacity: number): string {
  return `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')}, ${opacity})`
}

/** `amount` (0-1) of a color over another, as a translucent layer shows it. */
export function mix(over: string, under: string, amount: number): string {
  const channel = (i: number) =>
    Math.round(parseInt(over.slice(i, i + 2), 16) * amount + parseInt(under.slice(i, i + 2), 16) * (1 - amount))
  return `#${[1, 3, 5].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`
}

/** Same as CSS `color-mix(in srgb, <hex> 80%, #000)`: see Avatar.module.css. */
export function shade(hex: string, pct: number): string {
  const channel = (i: number) => Math.round((parseInt(hex.slice(i, i + 2), 16) * pct) / 100)
  return `#${[1, 3, 5].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`
}

/** As in tokens.css (a test keeps them equal): what does not depend on the two colors, or only to stay readable. */
export const FIXED = {
  light: {
    success: '#2f7a69',
    danger: '#b54630',
    warning: '#e9d985',
    'warning-strong': '#8f7c12',
    'cat-cerulean': '#007991',
    'cat-seagrass': '#3b8c79',
    'cat-gold': '#8f7c12',
    'cat-celadon': '#4e8a56',
    'cat-indigo': '#222e50',
    'cat-peach': '#c4611f',
    'cat-lavender': '#7f68d4',
    'cat-pink': '#cc4d78',
    'cat-sky': '#2f7fc4',
    'cat-sand': '#8f7440',
    'cat-sage': '#6f7f2e',
    'cat-coral': '#d0442f',
  },
  dark: {
    success: '#7cc3ae',
    danger: '#e7866f',
    warning: '#e9d985',
    'warning-strong': '#e9d985',
    'cat-cerulean': '#5fb8c9',
    'cat-seagrass': '#56b39b',
    'cat-gold': '#e9d985',
    'cat-celadon': '#bcd8c1',
    'cat-indigo': '#9aa6cf',
    'cat-peach': '#f2a07b',
    'cat-lavender': '#a796e4',
    'cat-pink': '#e88fa6',
    'cat-sky': '#7fb7e6',
    'cat-sand': '#c9b27c',
    'cat-sage': '#b5c27a',
    'cat-coral': '#ee8a72',
  },
} as const

export function buildColors(skin: Skin, { base, accent }: SkinColors, theme: Theme): Colors {
  const dark = theme === 'dark'
  const tints = skin[theme] as Tints
  const away = dark ? 'lighter' : 'darker'
  const tone = toLch(base)
  // A grey base tints nothing; the skin's own strength needs a base with some color.
  const strength = Math.min(1, tone.c / Math.min(0.06, toLch(skin.base).c))
  const neutral = ([l, c]: readonly [number, number], turn = 0) =>
    toHex({ l, c: c * strength, h: tone.h + (turn * Math.PI) / 180 })

  const paper = neutral(tints.paper, tints.turn)
  const surface = neutral(tints.surface, tints.turn)
  const raised = neutral(tints.raised, tints.turn)
  const pages = [paper, surface, raised]
  // Text also crosses what the skin paints on its pages.
  const drawn = toLch(accent)
  const accentWash = toHex({ ...drawn, l: dark ? 0.3 : 0.94, c: Math.min(drawn.c, 0.07) })
  const washed = tints.wash ? [mix(base, paper, tints.wash), accentWash] : []
  const soft = toHex({ l: dark ? 0.38 : 0.89, c: Math.min(tone.c * 0.55, dark ? 0.05 : 0.055), h: tone.h })
  const track = toHex({ l: tints.raised[0] - (dark ? -0.06 : 0.045), c: Math.min(tone.c, 0.02), h: tone.h })
  const readable = (min: number, on: string[]) => (hex: string) => on.every((page) => contrast(hex, page) >= min)

  const text = move(neutral(tints.ink), away, readable(7, [...pages, soft]))
  const muted = move(
    toHex({ l: dark ? 0.76 : 0.52, c: Math.min(tone.c, 0.03), h: tone.h }),
    away,
    readable(4.6, [...pages, ...washed]),
  )
  const primary = move(base, away, (hex) => readable(4.5, [...pages, ...washed])(hex) && contrast(hex, track) >= 3)
  // Text on a filled button: the darkest or the lightest of the skin, black or white where they aren't enough.
  const on = (fill: string) =>
    [dark ? paper : surface, dark ? text : neutral([0.2, 0.03]), '#ffffff', '#000000']
      .filter((hex) => contrast(hex, fill) >= 4.6)
      .at(0) ?? '#000000'
  const pressed = toLch(primary)
  // In the dark, a dark accent would disappear.
  const highlight = dark ? move(accent, 'lighter', readable(3, pages)) : accent

  const fixed = FIXED[theme]
  const colors: Colors = {
    '--bg': paper,
    '--surface': surface,
    '--surface-2': raised,
    '--text': text,
    '--text-muted': muted,
    '--primary': primary,
    '--on-primary': on(primary),
    '--primary-pressed': toHex({ ...pressed, l: pressed.l + (dark ? 0.05 : -0.05) }),
    '--accent': highlight,
    '--on-accent': on(highlight),
    '--accent-wash': accentWash,
    '--soft': soft,
    '--track': track,
    '--border': alpha(text, tints.line),
    '--scrim': alpha(dark ? '#000000' : toHex({ l: 0.2, c: Math.min(tone.c, 0.04), h: tone.h }), dark ? 0.6 : 0.45),
    '--chart-grid': alpha(text, 0.1),
    '--success': move(fixed.success, away, readable(4.6, pages)),
    '--danger': move(fixed.danger, away, (hex) => readable(4.6, pages)(hex) && contrast(hex, track) >= 3),
    '--warning-strong': move(fixed['warning-strong'], away, readable(3, [...pages, track])),
  }
  for (const [name, hex] of Object.entries(fixed)) {
    if (!name.startsWith('cat-')) continue
    colors[`--${name}`] = move(
      hex,
      away,
      // As an icon on every page, and behind a member's initial.
      (cat) => readable(3, pages)(cat) && contrast(surface, dark ? cat : shade(cat, 80)) >= 4.5,
    )
  }
  return colors
}

export function isColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}
