import type { CategoryColorKey } from '../categories/palette'

/**
 * Categories created the first time an allowed user enters and the
 * collection is empty. Ids are deterministic, so two phones seeding at the
 * same time write the very same documents.
 */
interface SeedCategory {
  id: string
  name: string
  icon: string
  color: CategoryColorKey
  subcategories: { id: string; name: string; icon: string }[]
}

export const GENERALI_ID = 'generali'

export const SEED_CATEGORIES: SeedCategory[] = [
  {
    id: 'casa',
    name: 'Economia di casa',
    icon: 'HouseLine',
    color: 'cerulean',
    subcategories: [
      { id: 'casa-bollette', name: 'Bollette', icon: 'Lightning' },
      { id: 'casa-affitto-mutuo', name: 'Affitto/Mutuo', icon: 'Key' },
      { id: 'casa-manutenzione', name: 'Manutenzione', icon: 'Wrench' },
      { id: 'casa-arredamento', name: 'Arredamento', icon: 'Armchair' },
      { id: 'casa-tecnologia', name: 'Tecnologia', icon: 'Laptop' },
      { id: 'casa-pulizia', name: 'Pulizia e casalinghi', icon: 'Broom' },
    ],
  },
  {
    id: 'alimentari',
    name: 'Alimentari',
    icon: 'ShoppingCart',
    color: 'seagrass',
    subcategories: [
      { id: 'alimentari-supermercato', name: 'Supermercato', icon: 'Basket' },
      { id: 'alimentari-negozi', name: 'Negozi e mercato', icon: 'Storefront' },
    ],
  },
  {
    id: 'trasporti',
    name: 'Trasporti',
    icon: 'Car',
    color: 'sky',
    subcategories: [
      { id: 'trasporti-carburante', name: 'Carburante', icon: 'GasPump' },
      { id: 'trasporti-manutenzione', name: 'Manutenzione auto', icon: 'Wrench' },
      { id: 'trasporti-assicurazione', name: 'Assicurazione e bollo', icon: 'ShieldCheck' },
      { id: 'trasporti-mezzi', name: 'Mezzi pubblici', icon: 'Bus' },
      { id: 'trasporti-parcheggi', name: 'Parcheggi e pedaggi', icon: 'RoadHorizon' },
    ],
  },
  {
    id: 'salute',
    name: 'Salute',
    icon: 'Heartbeat',
    color: 'coral',
    subcategories: [
      { id: 'salute-farmacia', name: 'Farmacia', icon: 'Pill' },
      { id: 'salute-visite', name: 'Visite mediche', icon: 'Stethoscope' },
      { id: 'salute-dentista', name: 'Dentista', icon: 'Tooth' },
    ],
  },
  {
    id: 'persona',
    name: 'Persona',
    icon: 'User',
    color: 'lavender',
    subcategories: [
      { id: 'persona-abbigliamento', name: 'Abbigliamento', icon: 'TShirt' },
      { id: 'persona-cura', name: 'Cura della persona', icon: 'HandSoap' },
      { id: 'persona-formazione', name: 'Formazione', icon: 'GraduationCap' },
    ],
  },
  {
    id: 'tempo-libero',
    name: 'Tempo libero',
    icon: 'Popcorn',
    color: 'peach',
    subcategories: [
      { id: 'tempo-libero-ristoranti', name: 'Ristoranti e bar', icon: 'ForkKnife' },
      { id: 'tempo-libero-svago', name: 'Svago', icon: 'FilmSlate' },
      { id: 'tempo-libero-viaggi', name: 'Viaggi', icon: 'AirplaneTilt' },
      { id: 'tempo-libero-sport', name: 'Sport e hobby', icon: 'SoccerBall' },
    ],
  },
  {
    id: 'abbonamenti',
    name: 'Abbonamenti',
    icon: 'ArrowsClockwise',
    color: 'gold',
    subcategories: [
      { id: 'abbonamenti-streaming', name: 'Streaming', icon: 'TelevisionSimple' },
      { id: 'abbonamenti-software', name: 'Software', icon: 'AppWindow' },
      { id: 'abbonamenti-palestra', name: 'Palestra', icon: 'Barbell' },
    ],
  },
  {
    id: 'regali',
    name: 'Regali',
    icon: 'Gift',
    color: 'pink',
    subcategories: [
      { id: 'regali-donazione', name: 'Donazione', icon: 'HandHeart' },
      { id: 'regali-gioco', name: 'Gioco', icon: 'DiceFive' },
      { id: 'regali-ricorrenze', name: 'Ricorrenze', icon: 'Cake' },
    ],
  },
  {
    id: 'tasse',
    name: 'Tasse e servizi',
    icon: 'Bank',
    color: 'sand',
    subcategories: [
      { id: 'tasse-tasse', name: 'Tasse', icon: 'Receipt' },
      { id: 'tasse-banca', name: 'Banca e commissioni', icon: 'CreditCard' },
      { id: 'tasse-assicurazioni', name: 'Assicurazioni', icon: 'Umbrella' },
    ],
  },
  {
    id: GENERALI_ID,
    name: 'Generali',
    icon: 'DotsThreeCircle',
    color: 'indigo',
    subcategories: [],
  },
]

/** Order used for "Generali": always last. */
export const GENERALI_ORDER = 1000

export interface SeedDoc {
  id: string
  data: Record<string, unknown>
}

/** Firestore documents for the seed, stamped with the given uid and timestamp value. */
export function buildSeedDocs(uid: string, now: unknown): SeedDoc[] {
  const stamps = { createdAt: now, updatedAt: now, updatedBy: uid }
  const docs: SeedDoc[] = []
  SEED_CATEGORIES.forEach((category, index) => {
    const isSystem = category.id === GENERALI_ID
    docs.push({
      id: category.id,
      data: {
        name: category.name,
        parentId: null,
        icon: category.icon,
        color: category.color,
        order: isSystem ? GENERALI_ORDER : index,
        isSystem,
        animationKey: null,
        budgetMonthlyCents: null,
        alertThresholds: [80, 100],
        ...stamps,
      },
    })
    category.subcategories.forEach((sub, subIndex) => {
      docs.push({
        id: sub.id,
        data: {
          name: sub.name,
          parentId: category.id,
          icon: sub.icon,
          color: category.color,
          order: subIndex,
          isSystem: false,
          animationKey: null,
          ...stamps,
        },
      })
    })
  })
  return docs
}
