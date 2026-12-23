import { describe, expect, it } from 'vitest'
import { CATEGORY_ICONS } from '../../src/categories/iconCatalog'
import { ICON_GROUPS, ICON_KEYS, iconMatchesSearch, suggestIcon } from '../../src/categories/iconMeta'
import { FALLBACK_ICON } from '../../src/categories/useCategoryIcons'

describe('category icons', () => {
  it('has the same icons in the catalog and in the picker, once each', () => {
    expect(new Set(ICON_KEYS).size).toBe(ICON_KEYS.length)
    expect([...ICON_KEYS].sort()).toEqual(Object.keys(CATEGORY_ICONS).sort())
    expect(CATEGORY_ICONS[FALLBACK_ICON]).toBeDefined()
    expect(ICON_KEYS.length).toBeGreaterThan(200)
  })

  it('keeps every icon offered before (they are stored in Firestore)', () => {
    const before =
      'AirplaneTilt AppWindow Armchair ArrowsClockwise Baby Bank Barbell Basket Bed Bicycle Book Broom Bus Cake Camera Car Cat Coffee Confetti Couch CreditCard DeviceMobile DiceFive Dog DotsThreeCircle Dress Drop FilmSlate FirstAid Flame ForkKnife GameController GasPump Gift GraduationCap Hammer HandHeart HandSoap Headphones Heartbeat HouseLine Key Laptop Lightning MapPin Mountains MusicNotes Package PaintBrush PawPrint PiggyBank Pill Pizza Plant Popcorn Receipt RoadHorizon Scissors ShieldCheck ShoppingCart Sneaker SoccerBall Sparkle Stethoscope Storefront Suitcase TShirt Tag TelevisionSimple Tent Ticket Tooth Train Truck Umbrella User WifiHigh Wine Wrench'
    for (const key of before.split(' ')) expect(CATEGORY_ICONS[key], key).toBeDefined()
  })

  it('suggests an icon from the category name', () => {
    expect(suggestIcon('Bollette')).toBe('Lightning')
    expect(suggestIcon('Affitto/Mutuo')).toBe('Key')
    expect(suggestIcon('Supermercato')).toBe('ShoppingCart')
    expect(suggestIcon('Ristoranti e bar')).toBe('ForkKnife')
    expect(suggestIcon('Pizzeria')).toBe('Pizza')
    expect(suggestIcon('Carburante')).toBe('GasPump')
    expect(suggestIcon('Dentista')).toBe('Tooth')
    expect(suggestIcon('Veterinario')).toBe('PawPrint')
    expect(suggestIcon('Polizza vita')).toBe('UmbrellaSimple')
    expect(suggestIcon('Cura della persona')).toBe('Sparkle')
    expect(suggestIcon('Tennis')).toBe('TennisBall')
    expect(suggestIcon('Xyzzy')).toBeNull()
    expect(suggestIcon('')).toBeNull()
  })

  it('fits the categories of the house (as reorganised on 30/09)', () => {
    const expected: Record<string, string> = {
      'Economia di casa': 'HouseLine',
      'Affitto/Mutuo': 'Key',
      'Tecnologia elettrodomestici': 'Laptop',
      Manutenzione: 'Wrench',
      'Ferramenta e bricolage': 'Toolbox',
      'Utenza elettricità': 'Lightning',
      Arredamento: 'Armchair',
      'Utenza acqua': 'Drop',
      'Utenza gas': 'Flame',
      'Utenza internet fibra': 'WifiHigh',
      'Spese condominiali': 'Buildings',
      'Spesa e Alimentari': 'ShoppingCart',
      Supermercato: 'ShoppingCart',
      'Negozi e mercato': 'Storefront',
      'Pulizia e casalinghi': 'Broom',
      'Pranzo lavoro': 'ForkKnife',
      Trasporti: 'Car',
      Carburante: 'GasPump',
      'Manutenzione auto': 'Wrench',
      Assicurazione: 'ShieldCheck',
      'Mezzi pubblici': 'Bus',
      'Parcheggi e pedaggi': 'Signpost',
      Bollo: 'Stamp',
      'Tagliando, revisione e riparazioni': 'Engine',
      Salute: 'Heartbeat',
      Farmacia: 'Pill',
      'Visite mediche': 'Stethoscope',
      Dentista: 'Tooth',
      Ottico: 'Eyeglasses',
      Persona: 'Person',
      Abbigliamento: 'TShirt',
      'Cura della persona': 'Sparkle',
      Formazione: 'GraduationCap',
      'Sport e hobby': 'SoccerBall',
      Accessori: 'Handbag',
      'Tempo libero': 'Popcorn',
      Ristorante: 'ForkKnife',
      Svago: 'Ticket',
      Aereo: 'AirplaneTilt',
      'Bar, colazioni e aperitivi': 'Coffee',
      'Albergo AirBnB': 'Bed',
      'Libri graphic novel': 'Book',
      Abbonamenti: 'ArrowsClockwise',
      'Cloud e Software': 'Cloud',
      Streaming: 'TelevisionSimple',
      Sim: 'SimCard',
      Regali: 'Gift',
      Donazione: 'HandHeart',
      Ricorrenze: 'Cake',
      'Tasse e servizi': 'Bank',
      Tasse: 'Receipt',
      'Banca e commissioni': 'Bank',
      Assicurazioni: 'ShieldCheck',
      'Polizze fondo pensione': 'PiggyBank',
      Ristrutturazione: 'Hammer',
      'Architetto/Pratiche': 'Blueprint',
      'Cantiere e manodopera': 'HardHat',
      Impianti: 'Plug',
      'Infissi e serramenti': 'Door',
      'Pavimenti rivestimenti sanitari': 'Checkerboard',
      Finiture: 'Swatches',
      Elettrodomestici: 'WashingMachine',
      'Illuminazione e complementi': 'Lightbulb',
      Generali: 'DotsThreeCircle',
    }
    const got = Object.fromEntries(Object.keys(expected).map((name) => [name, suggestIcon(name)]))
    expect(got).toEqual(expected)
  })

  it('finds icons by Italian name or word in the picker', () => {
    const all = ICON_GROUPS.flatMap((g) => g.icons)
    const found = (q: string) => all.filter((m) => iconMatchesSearch(m, q)).map((m) => m.key)
    expect(found('pizza')).toContain('Pizza')
    expect(found('bollette')).toContain('Lightning')
    expect(found('caffè')).toContain('Coffee')
    expect(found('')).toHaveLength(all.length)
  })
})
