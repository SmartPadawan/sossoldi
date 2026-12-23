import type { Category } from '../data/types'
import { normalizeText } from '../lib/text'

/**
 * Shop names as banks write them → a key (to group movements and remember
 * the category chosen for a shop) and a readable title.
 */

const LEGAL =
  /\b(s\.?r\.?l\.?s?|s\.?p\.?a\.?|s\.?n\.?c\.?|s\.?a\.?s\.?|s\.?a\.?|aps|ets|et|apd|ltd|limited|gmbh|inc|llc|bv|sarl|srls|et cie|s\.?c\.?a\.?|di [a-z]\.?)$/i

/** "CONAD 9480" → "conad"; "Amazon.it www.amazon.it" → "amazon". */
export function merchantKey(merchant: string): string {
  const words = normalizeText(merchant)
    // "EASYJET000ABCDEF": the name, without the booking code glued to it.
    .replace(/\b([a-z]{3,})\d{3,}\S*/g, '$1')
    .replace(/https?:\/\/|www\.|\.(com|it|eu|net|org)\b/g, ' ')
    .replace(/[^a-z& ]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 1 && !['di', 'e', 'del', 'della', 'srl', 'spa', 'snc', 'sas', 'aps', 'ltd'].includes(w))
  return words.slice(0, 3).join(' ') || normalizeText(merchant).slice(0, 30)
}

/** "COIL MILANO DUOMO" → "Coil Milano Duomo" (max 40 characters). */
export function merchantTitle(merchant: string): string {
  let text = merchant
    .replace(/\b(www\.)?[\w-]+\.(com|it|eu)\/\S*/gi, ' ')
    // "HTTPS://WWW.TICKETSHOP", "WWW.BATTELLI.IT", "POLIZZE.ESEMPIO.IT": just the name.
    .replace(/https?:\/\/|\bwww\./gi, ' ')
    .replace(/\.(com|it|eu|net|org)\b/gi, ' ')
    .replace(/(\p{L}{3,})\.(\p{L}{2,})/gu, '$1 $2')
    .replace(/\+\d+/g, ' ')
    .replace(/\b(\p{L}{3,})\d{3,}[\w-]*/gu, '$1')
    .replace(/[\w-]*\d{3,}[\w-]*/g, ' ')
    .replace(/[*+#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  for (let i = 0; i < 3; i += 1) text = text.replace(LEGAL, '').trim()
  const titled = text
    .toLowerCase()
    .replace(/(^|[\s/(-])(\p{L})/gu, (_m, space: string, letter: string) => space + letter.toUpperCase())
  return (titled || merchant).slice(0, 40).trim()
}

/**
 * Starter dictionary: shop name patterns → a title and words to look for in
 * the names of the household's categories (subcategories first). The
 * categories are the household's own, so the match is by name.
 */
interface Known {
  pattern: RegExp
  title?: string
  hints: string[]
}

const KNOWN: Known[] = [
  { pattern: /\bconad\b/i, title: 'Conad', hints: ['supermercat', 'spesa'] },
  { pattern: /\bcoop\b/i, title: 'Coop', hints: ['supermercat', 'spesa'] },
  { pattern: /\blidl\b/i, title: 'Lidl', hints: ['supermercat', 'spesa'] },
  { pattern: /eurospin/i, title: 'Eurospin', hints: ['supermercat', 'spesa'] },
  { pattern: /esselunga/i, title: 'Esselunga', hints: ['supermercat', 'spesa'] },
  { pattern: /carrefour/i, title: 'Carrefour', hints: ['supermercat', 'spesa'] },
  {
    pattern: /\b(pam|despar|sigma|aldi|penny|md|tigros|iper|interm?arche|leclerc|giacomazzi|market|supermerc)/i,
    hints: ['supermercat', 'spesa'],
  },
  { pattern: /\bcoil\b/i, title: 'Coil', hints: ['carburant'] },
  {
    pattern: /(\b(total|dyneff|eni|agip|q8|esso|tamoil|ip|api|repsol)\b|carburant|goldengas|benzin)/i,
    hints: ['carburant'],
  },
  {
    pattern: /(autostrad|autovia|\bsalt\b|\bcdt\b|sanef|cofiroute|aprr|\bsapn\b|telepass|pedagg|fastpay)/i,
    hints: ['pedagg', 'parchegg'],
  },
  { pattern: /(easypark|parkos|parcheg|parking|apcoa)/i, hints: ['parchegg'] },
  { pattern: /farmaci/i, hints: ['farmac'] },
  { pattern: /(dentist|odontoiatr)/i, hints: ['dentist'] },
  { pattern: /ottic/i, hints: ['ottic'] },
  { pattern: /(unipol|polizza vita|fondo pension)/i, title: 'Unipol', hints: ['polizz', 'pension', 'assicuraz'] },
  { pattern: /(assirebe|rc auto)/i, hints: ['assicurazione', 'assicuraz'] },
  { pattern: /\biliad\b/i, title: 'Iliad', hints: ['sim', 'telefon'] },
  { pattern: /wind ?tre/i, title: 'Wind Tre', hints: ['internet', 'fibra', 'sim'] },
  { pattern: /(tim|vodafone|fastweb|ho\. mobile)\b/i, hints: ['sim', 'telefon'] },
  { pattern: /gas sales|\bgas\b/i, title: 'Gas Sales', hints: ['gas'] },
  { pattern: /(enel|hera|iren|edison|a2a)\b/i, hints: ['elettric', 'luce'] },
  { pattern: /emiliambiente|acquedott/i, title: 'EmiliAmbiente', hints: ['acqua'] },
  { pattern: /(netflix|prime video|disney|spotify|dazn|kindle|audible)/i, hints: ['streaming'] },
  {
    pattern: /(anthropic|claude|google|apple\.com|icloud|microsoft|adobe|aescripts|dropbox)/i,
    hints: ['cloud', 'software'],
  },
  {
    pattern: /(h&m|hm it|\bovs\b|calzedonia|intimissimi|zara|decathlon|primark|benetton|zalando|vinted)/i,
    hints: ['abbigliament'],
  },
  {
    pattern:
      /(\bpizz(a|e|eria|erie)\b|ristorant|trattori|osteri|sushi|bouillon|burger|mcdonald|kebab|doppiomalto|\bpoke\b)/i,
    hints: ['ristorant'],
  },
  { pattern: /(\bbar\b|caff|gelater|pasticcer|bakery|panetter)/i, hints: ['bar', 'colazion'] },
  {
    pattern: /(cinema|space|uci|teatro|museo|ticketland|vivaticket|ticketone|bigliett|park g[uü]?ell)/i,
    hints: ['svago'],
  },
  { pattern: /(heymondo|allianz travel|assicurazione viaggio)/i, hints: ['assicurazione viagg', 'viagg', 'assicuraz'] },
  { pattern: /(brico|\bobi\b|leroy|ferrament)/i, hints: ['ferrament', 'bricolag'] },
  { pattern: /(acqua & sapone|acqua e sapone|tigota|piu me|\btedi\b)/i, hints: ['pulizi', 'casaling'] },
  { pattern: /(feltrinelli|libreri|mondadori|giunti|libraccio)/i, hints: ['libri'] },
  { pattern: /(cars on booking|rentalcars|top ?car|autonoleggio|rent a car)/i, hints: ['noleggio', 'mezzi', 'aereo'] },
  { pattern: /booking/i, title: 'Booking.com', hints: ['albergo', 'airbnb'] },
  { pattern: /airbnb/i, title: 'Airbnb', hints: ['albergo', 'airbnb'] },
  { pattern: /(hotel|albergo|b&b)/i, hints: ['albergo', 'airbnb'] },
  { pattern: /(amazon|amzn)/i, title: 'Amazon', hints: [] },
  { pattern: /(ryanair|easyjet|wizz|ita airways|vueling|volotea)/i, hints: ['aereo'] },
  { pattern: /(trenitalia|italo|flix|\btper\b|\bseta\b|navigo|atm milano|metro)/i, hints: ['mezzi'] },
  { pattern: /(europcar|goldcar|hertz|avis|sixt)/i, hints: ['mezzi', 'aereo'] },
  { pattern: /teaming|donazion|unicef|emergency/i, hints: ['donazion'] },
  { pattern: /(sport|palestr|piscin)/i, hints: ['sport'] },
  { pattern: /(nail|beauty|parrucch|estetic|barbier)/i, hints: ['cura'] },
  { pattern: /(\bnexi\b|carta di credito)/i, title: 'Carta di credito Nexi', hints: ['carta'] },
  { pattern: /(crédit agricole|credit agricole)/i, title: 'Crédit Agricole', hints: ['banca', 'commission'] },
  { pattern: /banca etica/i, title: 'Banca Etica', hints: ['banca', 'commission'] },
  { pattern: /bollo auto/i, title: 'Bollo auto', hints: ['bollo', 'tasse'] },
  { pattern: /pagopa/i, title: 'PagoPA', hints: ['tasse'] },
  { pattern: /(comune di|agenzia entrate|\bader\b)/i, hints: ['tasse'] },
  { pattern: /azienda unit sanitaria|ausl|\basl\b/i, hints: ['visite', 'medic'] },
]

export interface Suggestion {
  categoryId: string
  subcategoryId: string | null
}

function startsWithWord(name: string, hint: string): boolean {
  return normalizeText(name)
    .split(/[^a-z0-9]+/)
    .some((w) => w.startsWith(hint))
}

/** The household category whose name fits one of the hints (subcategories first). */
export function categoryForHints(
  hints: readonly string[],
  mains: readonly Category[],
  subcategoriesOf: (id: string) => Category[],
): Suggestion | null {
  for (const hint of hints) {
    for (const main of mains) {
      const sub = subcategoriesOf(main.id).find((s) => startsWithWord(s.name, hint))
      if (sub) return { categoryId: main.id, subcategoryId: sub.id }
    }
    const main = mains.find((m) => startsWithWord(m.name, hint))
    if (main) return { categoryId: main.id, subcategoryId: null }
  }
  return null
}

/** What the starter dictionary knows about a shop: a nicer title and category hints. */
export function knownMerchant(text: string): { title?: string; hints: string[] } | null {
  const hit = KNOWN.find((k) => k.pattern.test(text))
  return hit ? { title: hit.title, hints: hit.hints } : null
}

/**
 * Amazon sells everything: the category comes from what was bought (the
 * order history's item titles), matched to the household's category names.
 */
const PRODUCTS: { pattern: RegExp; hints: string[] }[] = [
  {
    pattern: /(integrator|vitamin|fertilit|test (di )?ovulazion|test di gravidanza|farmac|cerott|termometr)/i,
    hints: ['farmac'],
  },
  { pattern: /lenti a contatto|occhial/i, hints: ['ottic'] },
  { pattern: /(ediz\.|\blibr[oi]\b|romanzo|\bvol\. \d|fumett|graphic novel)/i, hints: ['libri'] },
  {
    pattern: /(\blego\b|xbox|playstation|nintendo|controller|karaoke|videogioc|giochi di carte|pokemon|puzzle)/i,
    hints: ['sport e hobby', 'hobby', 'svago'],
  },
  {
    pattern:
      /(\bssd\b|\busb\b|hdmi|\bcavo\b|ipad|iphone|\bcover\b|tracker|tastier|\bmouse\b|monitor|cuffie|caricator)/i,
    hints: ['tecnolog'],
  },
  {
    pattern: /(ventilator|bilancia|aspirapolvere|spazzolino elettric|frullator|elettrodomestic)/i,
    hints: ['elettrodomestic', 'tecnolog'],
  },
  { pattern: /(sacchett|detersiv|spugn|guanti monouso|pulizia|carta igienica)/i, hints: ['pulizi', 'casaling'] },
  { pattern: /(irrigazion|giardin|piante|vaso|spago|fiori finti|steli)/i, hints: ['giardin', 'ferrament', 'bricolag'] },
  { pattern: /(nastro isolante|trapano|\bviti\b|attrezz|colla a caldo)/i, hints: ['ferrament', 'bricolag'] },
  {
    pattern: /(penne|colla stick|tempere|cartoncin|quadern|risma|carta a4|cancelleri|pennarell)/i,
    hints: ['cancelleri', 'formazion', 'hobby'],
  },
  { pattern: /(scaldacera|ceretta|trucco|crema viso|shampoo|rasoio|depilazion)/i, hints: ['cura'] },
  { pattern: /(maglietta|t-shirt|\btee\b|felpa|scarpe|calze|pantalon)/i, hints: ['abbigliament'] },
  { pattern: /(caccia al tesoro|festa|party|compleann)/i, hints: ['ricorrenz', 'regal'] },
  { pattern: /(adesivi murali|mensola|decorazion|cuscin|tende|lampad|quadr)/i, hints: ['arredament'] },
]

/** Hints from the first item that says something (the order's main purchase). */
export function productHints(items: readonly string[]): string[] {
  for (const item of items) {
    const hit = PRODUCTS.find((p) => p.pattern.test(item))
    if (hit) return hit.hints
  }
  return []
}

/** "LEGO Botanicals Crisantemo - Fiore Finto…" → "Amazon · LEGO Botanicals Crisantemo" (max 40). */
export function amazonTitle(items: readonly string[]): string {
  const first = (items[0] ?? '')
    .split(/ [-–|] |: /)[0]
    .replace(/,$/, '')
    .trim()
  const words = first.split(' ')
  let title = 'Amazon ·'
  for (const w of words) {
    if (`${title} ${w}`.length > 40) break
    title = `${title} ${w}`
  }
  // Not ending on a cut-off "e", "di", "per"… nor on punctuation.
  title = title.replace(/[,;.:]+$/, '').replace(/( (e|di|da|per|con|in|a|il|la|le|del|della|con))+$/i, '')
  return title === 'Amazon ·' ? 'Amazon' : title
}
