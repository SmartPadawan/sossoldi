/**
 * The skins of Altro › Aspetto › Skin. Each one is:
 * - here: its two colors (base and accent) and how strongly they tint paper, cards and ink;
 * - in src/styles/skins.css: fonts, corners, shadows and decorations;
 * - in src/copy/it.ts (skins.names, skins.hints): how it is called.
 * All the other colors are worked out from base and accent by ./palette.ts, light and dark.
 * A skin made for one theme only has just that one, and brings it along whatever the choice in Tema.
 * "classica" is the look of src/styles/tokens.css, untouched until someone changes its colors.
 */
export type SkinId =
  | 'classica'
  | 'scontrino'
  | 'quaderno'
  | 'maiolica'
  | 'moka'
  | 'edicola'
  | 'lido'
  | 'neon'
  | 'terminale'
  | 'lavagna'
  | 'planetario'
  | 'blueprint'
  | 'architetto'
  | 'acquerello'
  | 'erbario'

export type Theme = 'light' | 'dark'

export interface SkinColors {
  base: string
  accent: string
}

/** Lightness and chroma (OKLCH) of a neutral; the hue comes from the base color. */
type Tint = readonly [lightness: number, chroma: number]

export interface Tints {
  /** The page. */
  paper: Tint
  /** Cards and sheets. */
  surface: Tint
  /** Fields, soft buttons, pressed rows. */
  raised: Tint
  /** Text. */
  ink: Tint
  /** Opacity of borders and dividers. */
  line: number
  /** Strongest patch of base color drawn under the text (0-1), when the skin paints its pages. */
  wash?: number
  /** Degrees between the hue of paper and cards and the one of the base color: green ink on ivory. */
  turn?: number
}

export interface Skin extends SkinColors {
  id: SkinId
  /** Families asked to Google Fonts; null for the ones index.html already loads. */
  fonts: string | null
  /** At least one of the two. */
  light?: Tints
  dark?: Tints
}

/** The theme a skin imposes, when it is made for one only. */
export function onlyTheme(skin: Skin): Theme | null {
  return !skin.light ? 'dark' : !skin.dark ? 'light' : null
}

const DARK: Tints = {
  paper: [0.23, 0.025],
  surface: [0.28, 0.03],
  raised: [0.33, 0.034],
  ink: [0.95, 0.01],
  line: 0.13,
}

export const SKINS: readonly Skin[] = [
  {
    id: 'classica',
    base: '#007991',
    accent: '#e9d985',
    fonts: null,
    light: { paper: [0.985, 0.005], surface: [1, 0], raised: [0.965, 0.01], ink: [0.31, 0.055], line: 0.12 },
    dark: { paper: [0.235, 0.04], surface: [0.28, 0.045], raised: [0.32, 0.048], ink: [0.955, 0.008], line: 0.1 },
  },
  {
    id: 'scontrino',
    base: '#2f3b52',
    accent: '#ff7a2f',
    fonts: 'IBM+Plex+Mono:wght@600;700&family=IBM+Plex+Sans+Condensed:wght@400;500;700',
    light: { paper: [0.925, 0.006], surface: [0.992, 0.002], raised: [0.955, 0.004], ink: [0.27, 0.025], line: 0.18 },
    dark: { ...DARK, paper: [0.2, 0.01], surface: [0.26, 0.012], raised: [0.31, 0.014], line: 0.18 },
  },
  {
    id: 'quaderno',
    base: '#5a3fb5',
    accent: '#c5e84d',
    fonts: 'Playpen+Sans:wght@600;700',
    light: { paper: [0.985, 0.007], surface: [1, 0], raised: [0.96, 0.014], ink: [0.31, 0.08], line: 0.16 },
    dark: { ...DARK, paper: [0.225, 0.035], surface: [0.275, 0.042], raised: [0.325, 0.048] },
  },
  {
    id: 'maiolica',
    base: '#1f45a8',
    accent: '#f6c52e',
    fonts: 'Gloock&family=Mulish:wght@400;500;700',
    light: { paper: [0.965, 0.014], surface: [0.995, 0.003], raised: [0.945, 0.022], ink: [0.29, 0.09], line: 0.2 },
    dark: { ...DARK, paper: [0.22, 0.055], surface: [0.27, 0.065], raised: [0.32, 0.07], line: 0.2 },
  },
  {
    id: 'moka',
    base: '#5c3a26',
    accent: '#e0a45c',
    fonts: 'Jost:wght@400;500;600;700',
    light: { paper: [0.905, 0.005], surface: [0.965, 0.003], raised: [0.925, 0.006], ink: [0.27, 0.035], line: 0.16 },
    dark: { ...DARK, paper: [0.195, 0.018], surface: [0.245, 0.024], raised: [0.295, 0.03] },
  },
  {
    id: 'edicola',
    base: '#7c301c',
    accent: '#17607a',
    fonts: 'Barlow+Condensed:wght@600;700&family=Source+Serif+4:wght@400;500;700',
    light: { paper: [0.915, 0.036], surface: [0.94, 0.028], raised: [0.89, 0.04], ink: [0.22, 0.02], line: 0.28 },
    dark: { ...DARK, paper: [0.2, 0.018], surface: [0.235, 0.02], raised: [0.29, 0.026], line: 0.28 },
  },
  {
    id: 'lido',
    base: '#b8470f',
    accent: '#7fd4cf',
    fonts: 'Fredoka:wght@600&family=Nunito:wght@400;500;700',
    light: { paper: [0.968, 0.02], surface: [1, 0], raised: [0.955, 0.025], ink: [0.31, 0.055], line: 0.14 },
    dark: { ...DARK, paper: [0.225, 0.028], surface: [0.28, 0.034], raised: [0.33, 0.04] },
  },

  // Dark only.
  {
    id: 'neon',
    base: '#ff4fd0',
    accent: '#17f1e4',
    fonts: 'Chakra+Petch:wght@400;500;700',
    dark: {
      paper: [0.155, 0.035],
      surface: [0.2, 0.05],
      raised: [0.26, 0.065],
      ink: [0.96, 0.015],
      line: 0.18,
      wash: 0.1,
    },
  },
  {
    id: 'terminale',
    base: '#3df07f',
    accent: '#ffb000',
    fonts: 'VT323&family=Share+Tech+Mono',
    dark: {
      paper: [0.16, 0.018],
      surface: [0.195, 0.024],
      raised: [0.25, 0.034],
      ink: [0.92, 0.09],
      line: 0.28,
      wash: 0.05,
    },
  },
  {
    id: 'lavagna',
    base: '#a9dfc0',
    accent: '#ffe27a',
    fonts: 'Cabin+Sketch:wght@700&family=Cabin:wght@400;500;700',
    dark: {
      paper: [0.3, 0.032],
      surface: [0.34, 0.034],
      raised: [0.39, 0.038],
      ink: [0.97, 0.01],
      line: 0.3,
      wash: 0.06,
    },
  },
  {
    id: 'planetario',
    base: '#aab6ff',
    accent: '#f4dc9a',
    fonts: 'Marcellus&family=Mulish:wght@400;500;700',
    dark: {
      paper: [0.175, 0.05],
      surface: [0.23, 0.06],
      raised: [0.29, 0.07],
      ink: [0.96, 0.012],
      line: 0.18,
      wash: 0.1,
    },
  },

  // Light only.
  {
    id: 'blueprint',
    base: '#1a5fb4',
    accent: '#ff7a45',
    fonts: 'Saira+Semi+Condensed:wght@400;500;600;700',
    light: {
      paper: [0.965, 0.014],
      surface: [0.985, 0.007],
      raised: [0.94, 0.02],
      ink: [0.34, 0.09],
      line: 0.3,
      wash: 0.16,
    },
  },
  {
    id: 'architetto',
    base: '#2b2b2b',
    accent: '#ffd84d',
    fonts: 'Architects+Daughter&family=Work+Sans:wght@400;500;700',
    light: { paper: [0.985, 0], surface: [1, 0], raised: [0.955, 0], ink: [0.22, 0], line: 0.4 },
  },
  {
    id: 'acquerello',
    base: '#9a3f73',
    accent: '#ffc65c',
    fonts: 'Bellota:wght@700&family=Nunito+Sans:wght@400;500;700',
    light: {
      paper: [0.98, 0.007],
      surface: [0.995, 0.003],
      raised: [0.955, 0.014],
      ink: [0.32, 0.06],
      line: 0.16,
      wash: 0.16,
    },
  },
  {
    id: 'erbario',
    base: '#356340',
    accent: '#eea0b8',
    fonts: 'Libre+Caslon+Text:ital,wght@0,400;0,700;1,400',
    light: {
      paper: [0.95, 0.03],
      surface: [0.978, 0.018],
      raised: [0.925, 0.036],
      ink: [0.28, 0.04],
      line: 0.22,
      turn: -58,
    },
  },
]

export function skinOf(id: string | undefined): Skin {
  return SKINS.find((s) => s.id === id) ?? SKINS[0]
}

/** Offered for every skin, next to its own (names in copy.skins). */
export const BASE_COLORS = {
  petrolio: '#007991',
  cobalto: '#1f45a8',
  viola: '#5a3fb5',
  bordeaux: '#8a2846',
  mattone: '#b8470f',
  bosco: '#2f6b3c',
  grafite: '#3c434d',
} as const

export const ACCENT_COLORS = {
  oro: '#e9d985',
  limone: '#f6c52e',
  arancio: '#ff8a3d',
  corallo: '#ff7d6e',
  rosa: '#f7a6c1',
  lavanda: '#b9a5f0',
  acqua: '#7fd4cf',
  lime: '#c5e84d',
} as const
