/**
 * Icons offered for categories: key (stored in Firestore as `category.icon`,
 * the Phosphor name), Italian label, and the words that find it — both in the
 * picker's search and when suggesting an icon from a category name. Words
 * are lowercase without accents and match the start of a word ("bollett"
 * matches "Bollette"). The components themselves are in iconCatalog.ts,
 * loaded apart from the rest of the app.
 */
export interface IconMeta {
  key: string
  label: string
  words: readonly string[]
}

export interface IconGroup {
  label: string
  icons: readonly IconMeta[]
}

const i = (key: string, label: string, words: string): IconMeta => ({
  key,
  label,
  words: words ? words.split(' ') : [],
})

export const ICON_GROUPS: readonly IconGroup[] = [
  {
    label: 'Casa',
    icons: [
      i('HouseLine', 'Casa', 'casa economia domestic abitazion'),
      i('House', 'Casetta', 'immobil'),
      i('HouseSimple', 'Casa semplice', 'seconda-casa'),
      i('Key', 'Chiave', 'affitt mutu chiav locazion'),
      i('Buildings', 'Palazzo', 'condomin spese-condominiali palazz'),
      i('BuildingOffice', 'Ufficio', 'ufficio sede'),
      i('Door', 'Porta', 'porta serratur infiss serrament'),
      i('Garage', 'Garage', 'garage box parcheggio-casa'),
      i('Lightning', 'Luce', 'bollett luce energia elettricit enel'),
      i('Flame', 'Gas', 'gas riscaldament metano'),
      i('Fire', 'Fuoco', 'legna pellet camino stufa'),
      i('Drop', 'Acqua', 'acqua idric'),
      i('Thermometer', 'Termometro', 'clima temperatur'),
      i('Fan', 'Ventilatore', 'ventilator condizionator aria'),
      i('Snowflake', 'Freddo', 'condizionator frigo congelator'),
      i('SolarPanel', 'Pannelli solari', 'solar fotovoltaic pannell'),
      i('Plug', 'Presa', 'impiant elettricist spina'),
      i('Lightbulb', 'Lampadina', 'lampadin illuminazion'),
      i('Lamp', 'Lampada', 'lampad'),
      i('WifiHigh', 'Internet', 'internet wifi fibra adsl'),
      i('Phone', 'Telefono fisso', 'fisso linea-fissa'),
      i('Armchair', 'Poltrona', 'arredament mobili poltron'),
      i('Couch', 'Divano', 'divan salott soggiorn'),
      i('Bed', 'Letto', 'letto camera materass albergh hotel airbnb pernott'),
      i('Desk', 'Scrivania', 'scrivani studio-casa'),
      i('Chair', 'Sedia', 'sedi'),
      i('Image', 'Quadro', 'quadr decorazion'),
      i('Bathtub', 'Vasca', 'bagno vasca'),
      i('Shower', 'Doccia', 'doccia'),
      i('Toilet', 'Bagno', 'wc sanitari'),
      i('WashingMachine', 'Lavatrice', 'lavatric elettrodomestic lavanderi'),
      i('Oven', 'Forno', 'forno cucina elettrodomestic'),
      i('CookingPot', 'Pentola', 'pentol cucina stoviglie'),
      i('Knife', 'Coltello', 'coltell posate'),
      i('Broom', 'Scopa', 'pulizi casaling'),
      i('SprayBottle', 'Detersivo', 'detersiv prodotti-pulizia'),
      i('HandSoap', 'Sapone', 'sapon igien'),
      i('Trash', 'Rifiuti', 'rifiut tari spazzatur'),
      i('Recycle', 'Riciclo', 'ricicl'),
      i('Hammer', 'Martello', 'lavori ristrutturazion martell'),
      i('HardHat', 'Cantiere', 'cantier manodoper operai impresa edil'),
      i('Blueprint', 'Progetto', 'architett progett geometr pratiche permess'),
      i('Wall', 'Muro', 'muratur muri cartongess'),
      i('Checkerboard', 'Piastrelle', 'paviment piastrell rivestiment'),
      i('Swatches', 'Campionario', 'finitur campionar'),
      i('Ladder', 'Scala', 'scala'),
      i('Stairs', 'Scale', 'scale soppalc'),
      i('LampPendant', 'Lampadario', 'lampadar complementi-arredo'),
      i('Crane', 'Gru', 'costruzion'),
      i('Wrench', 'Chiave inglese', 'manutenzion riparazion'),
      i('Screwdriver', 'Cacciavite', 'fai-da-te'),
      i('Toolbox', 'Attrezzi', 'attrezz ferrament bricolag'),
      i('Pipe', 'Tubo', 'idraulic tubatur'),
      i('PaintBrush', 'Pennello', 'imbiancatur pittur'),
      i('PaintRoller', 'Rullo', 'tinteggiatur imbianc'),
      i('Plant', 'Pianta', 'piante giardin vivai'),
      i('Flower', 'Fiore', 'fiori fiorai'),
      i('FlowerTulip', 'Tulipano', 'bulbi'),
      i('Tree', 'Albero', 'giardin potatur verde'),
      i('Leaf', 'Foglia', 'orto ecolog'),
    ],
  },
  {
    label: 'Tecnologia',
    icons: [
      i('Laptop', 'Computer', 'tecnologi computer pc informatic elettronic'),
      i('Desktop', 'Monitor', 'monitor desktop'),
      i('DeviceMobile', 'Smartphone', 'telefon cellular smartphon ricaric'),
      i('SimCard', 'SIM', 'sim telefonia operator'),
      i('TelevisionSimple', 'TV', 'tv televisor streaming netflix'),
      i('Television', 'Televisione', 'canone-rai'),
      i('Headphones', 'Cuffie', 'cuffie audio'),
      i('SpeakerHigh', 'Cassa', 'cassa altoparlant stereo'),
      i('Printer', 'Stampante', 'stampant cartucc'),
      i('Camera', 'Fotocamera', 'foto fotograf fotocamer'),
      i('GameController', 'Videogiochi', 'videogioc console playstation xbox nintendo'),
      i('AppWindow', 'App', 'software app licenz'),
      i('Cloud', 'Cloud', 'cloud archiviazion backup'),
      i('Globe', 'Web', 'web domini sito'),
    ],
  },
  {
    label: 'Cibo',
    icons: [
      i('ShoppingCart', 'Carrello', 'alimentar supermercat spesa'),
      i('Basket', 'Cestino', 'cestin spesa-piccola'),
      i('ShoppingBag', 'Borsa della spesa', 'shopping acquist'),
      i('Storefront', 'Negozio', 'negozi mercat bottega alimentari-negozi'),
      i('Bread', 'Pane', 'pane forno panetteri panific'),
      i('Carrot', 'Verdura', 'verdur ortofrutt frutta'),
      i('OrangeSlice', 'Frutta', 'frutt'),
      i('Cherries', 'Ciliegie', 'ciliegi'),
      i('Avocado', 'Avocado', 'bio biologic'),
      i('Pepper', 'Peperone', 'spezie peperon'),
      i('Cheese', 'Formaggio', 'formagg latticin salumeri gastronomi'),
      i('Egg', 'Uova', 'uova colazion'),
      i('Fish', 'Pesce', 'pesce pescheri'),
      i('Grains', 'Cereali', 'cereali pasta'),
      i('CoffeeBean', 'Caffè in grani', 'capsul cialde'),
      i('ForkKnife', 'Ristorante', 'ristorant pranz cena mangiar trattori osteri'),
      i('Pizza', 'Pizza', 'pizz'),
      i('Hamburger', 'Hamburger', 'fast-food hamburger panin'),
      i('BowlFood', 'Ciotola', 'sushi etnic asporto'),
      i('BowlSteam', 'Zuppa', 'zupp ramen'),
      i('CallBell', 'Servizio', 'catering servizio'),
      i('Coffee', 'Caffè', 'caffe bar colazion'),
      i('TeaBag', 'Tè', 'tisan infus'),
      i('IceCream', 'Gelato', 'gelat gelateri'),
      i('Popsicle', 'Ghiacciolo', 'ghiaccio'),
      i('Cookie', 'Biscotto', 'biscott dolci merend'),
      i('Cake', 'Torta', 'torte pasticceri compleann ricorrenz'),
      i('Wine', 'Vino', 'vino enotec'),
      i('BeerBottle', 'Birra', 'birr'),
      i('BeerStein', 'Boccale', 'pub birreri'),
      i('Martini', 'Cocktail', 'cocktail aperitiv uscite serat'),
      i('Champagne', 'Brindisi', 'brindis spumant festa'),
    ],
  },
  {
    label: 'Trasporti',
    icons: [
      i('Car', 'Auto', 'auto macchin trasport'),
      i('CarProfile', 'Auto di profilo', 'autovettur'),
      i('CarSimple', 'Utilitaria', 'utilitari'),
      i('Jeep', 'Fuoristrada', 'suv fuoristrad'),
      i('Van', 'Furgone', 'furgon camper'),
      i('Motorcycle', 'Moto', 'moto'),
      i('Scooter', 'Monopattino', 'monopattin scooter'),
      i('Bicycle', 'Bicicletta', 'bici cicl'),
      i('GasPump', 'Benzina', 'carburant benzin gasoli diesel rifornim'),
      i('GasCan', 'Tanica', 'tanic'),
      i('ChargingStation', 'Ricarica', 'ricarica-auto colonnin elettric'),
      i('Engine', 'Motore', 'meccanic tagliand officin'),
      i('Tire', 'Gomme', 'gomme pneumatic gommist'),
      i('SteeringWheel', 'Volante', 'patente scuola-guida'),
      i('Speedometer', 'Contachilometri', 'revision'),
      i('RoadHorizon', 'Strada', 'pedagg autostrad strada'),
      i('Signpost', 'Cartello', 'parchegg sosta'),
      i('Bus', 'Autobus', 'autobus bus mezzi pubblic abbonamento-bus'),
      i('Train', 'Treno', 'treno trenitalia italo ferrovi'),
      i('TrainSimple', 'Treno regionale', 'regional'),
      i('Tram', 'Tram', 'tram'),
      i('Subway', 'Metro', 'metro metropolitan'),
      i('Taxi', 'Taxi', 'taxi uber ncc'),
      i('AirplaneTilt', 'Aereo', 'aere volo voli aeroport'),
      i('Airplane', 'Aeroplano', 'compagnia-aerea'),
      i('Boat', 'Traghetto', 'traghett nave'),
      i('Sailboat', 'Barca', 'barca vela'),
      i('Truck', 'Camion', 'trasloc spedizion corrier'),
      i('Tractor', 'Trattore', 'trattor agricol'),
    ],
  },
  {
    label: 'Viaggi e svago',
    icons: [
      i('Suitcase', 'Valigia', 'viagg vacanz'),
      i('SuitcaseRolling', 'Trolley', 'trolley bagagl'),
      i('MapPin', 'Luogo', 'gite gita escursion'),
      i('MapTrifold', 'Mappa', 'mappa guide turism'),
      i('Compass', 'Bussola', 'avventur'),
      i('Island', 'Isola', 'mare spiagg'),
      i('Umbrella', 'Ombrellone', 'ombrellon stabiliment lido'),
      i('Sun', 'Sole', 'estate sole'),
      i('Mountains', 'Montagna', 'montagn trekking'),
      i('Tent', 'Tenda', 'campegg campo tenda'),
      i('Campfire', 'Falò', 'scout falo'),
      i('PersonSimpleSki', 'Sci', 'sci skipass neve'),
      i('Ticket', 'Biglietto', 'svago bigliett event concert spettacol'),
      i('FilmSlate', 'Cinema', 'cinema film'),
      i('FilmStrip', 'Pellicola', 'pellicol'),
      i('Popcorn', 'Popcorn', 'tempo-libero divertiment'),
      i('MaskHappy', 'Teatro', 'teatr'),
      i('MusicNotes', 'Musica', 'music concert'),
      i('Guitar', 'Chitarra', 'chitarr strument'),
      i('PianoKeys', 'Pianoforte', 'pianofort lezioni-musica'),
      i('Microphone', 'Microfono', 'podcast microfon'),
      i('MicrophoneStage', 'Karaoke', 'karaok'),
      i('Palette', 'Arte', 'arte museo mostre pittur'),
      i('BookOpen', 'Libro aperto', 'lettur'),
      i('Book', 'Libro', 'libri libreri fumett graphic-novel'),
      i('Books', 'Libri', 'bibliotec'),
      i('Newspaper', 'Giornale', 'giornal quotidian rivist edicol'),
      i('PuzzlePiece', 'Puzzle', 'puzzle giochi'),
      i('DiceFive', 'Dado', 'giochi-da-tavolo gioco dadi'),
      i('PokerChip', 'Fiche', 'scommess lotteri casin'),
      i('Confetti', 'Festa', 'festa feste party'),
      i('Balloon', 'Palloncino', 'palloncin compleann bambini-feste'),
      i('Trophy', 'Coppa', 'gare coppa premi'),
      i('Rocket', 'Razzo', 'hobby'),
      i('Parachute', 'Paracadute', 'estrem'),
    ],
  },
  {
    label: 'Sport',
    icons: [
      i('Barbell', 'Palestra', 'palestr fitness pesi'),
      i('PersonSimpleRun', 'Corsa', 'corsa running atletic'),
      i('PersonSimpleBike', 'Ciclismo', 'ciclism'),
      i('PersonSimpleSwim', 'Nuoto', 'nuoto'),
      i('SwimmingPool', 'Piscina', 'piscin'),
      i('SoccerBall', 'Calcio', 'sport calcio calcett'),
      i('Basketball', 'Basket', 'basket pallacanestr'),
      i('Volleyball', 'Pallavolo', 'pallavol volley'),
      i('TennisBall', 'Tennis', 'tennis padel'),
      i('Racquet', 'Racchetta', 'racchett badminton'),
      i('PingPong', 'Ping pong', 'ping-pong'),
      i('Golf', 'Golf', 'golf'),
      i('Baseball', 'Baseball', 'baseball'),
      i('Football', 'Rugby', 'rugby'),
      i('Horse', 'Cavallo', 'equitazion cavall maneggi'),
      i('Anchor', 'Ancora', 'vela nautic'),
    ],
  },
  {
    label: 'Salute e persona',
    icons: [
      i('Heartbeat', 'Salute', 'salute sanita'),
      i('Pulse', 'Battito', 'esami analisi'),
      i('FirstAid', 'Pronto soccorso', 'medic cure'),
      i('FirstAidKit', 'Kit medico', 'parafarmac'),
      i('Pill', 'Pillola', 'farmac medicin'),
      i('Syringe', 'Siringa', 'vaccin iniezion'),
      i('Stethoscope', 'Stetoscopio', 'visit specialist ticket-sanitario'),
      i('Hospital', 'Ospedale', 'ospedal clinic'),
      i('Ambulance', 'Ambulanza', 'emergenz'),
      i('Tooth', 'Dente', 'dentist odontoiatr ortodonz'),
      i('Eye', 'Occhio', 'oculist vista'),
      i('Eyeglasses', 'Occhiali', 'occhial ottic lenti'),
      i('Bandaids', 'Cerotti', 'cerott medicazion'),
      i('Brain', 'Mente', 'psicolog terapi'),
      i('Heart', 'Cuore', 'benessere amore'),
      i('Wheelchair', 'Carrozzina', 'disabilita assistenz'),
      i('Virus', 'Virus', 'tampon'),
      i('Person', 'Persona', 'persona personal'),
      i('User', 'Utente', 'io mio'),
      i('Users', 'Persone', 'famiglia coppia noi'),
      i('Scissors', 'Parrucchiere', 'parrucchier barbier taglio capelli'),
      i('Sparkle', 'Estetica', 'estetic cura-della-persona bellezz unghie'),
      i('Diamond', 'Gioiello', 'gioiell oreficer'),
      i('Watch', 'Orologio', 'orologi'),
    ],
  },
  {
    label: 'Abbigliamento',
    icons: [
      i('TShirt', 'Maglietta', 'abbigliament vestit magliett'),
      i('Hoodie', 'Felpa', 'felp'),
      i('Dress', 'Vestito', 'vestito abito'),
      i('Pants', 'Pantaloni', 'pantalon jeans'),
      i('Sock', 'Calze', 'calze intim'),
      i('Sneaker', 'Scarpe', 'scarpe calzatur'),
      i('Boot', 'Stivali', 'stival'),
      i('BaseballCap', 'Cappello', 'cappell'),
      i('Handbag', 'Borsa', 'borse pelletteri accessor'),
      i('Backpack', 'Zaino', 'zain scuola-materiale'),
      i('CoatHanger', 'Gruccia', 'sartori lavanderia-abiti'),
      i('Crown', 'Corona', 'lusso'),
    ],
  },
  {
    label: 'Famiglia e animali',
    icons: [
      i('Baby', 'Bambino', 'bambin figli neonat'),
      i('BabyCarriage', 'Passeggino', 'passeggin infanzi pannolin'),
      i('Student', 'Studente', 'scuola student'),
      i('GraduationCap', 'Laurea', 'formazion universita cors istruzion'),
      i('Chalkboard', 'Lavagna', 'lezion ripetizion'),
      i('Notebook', 'Quaderno', 'cancelleri quadern'),
      i('PencilSimple', 'Matita', 'matit'),
      i('Pen', 'Penna', 'penn'),
      i('Ruler', 'Righello', 'righell'),
      i('Paperclip', 'Graffetta', 'graffett'),
      i('PawPrint', 'Zampa', 'animal pet veterinari'),
      i('Dog', 'Cane', 'cane cani toelettatur'),
      i('Cat', 'Gatto', 'gatt lettiera'),
      i('Bird', 'Uccello', 'uccell'),
      i('FishSimple', 'Pesciolino', 'acquari'),
      i('Rabbit', 'Coniglio', 'conigl'),
      i('Bone', 'Osso', 'croccantin'),
      i('Cow', 'Mucca', 'fattori'),
      i('Bug', 'Insetto', 'disinfestazion'),
      i('Butterfly', 'Farfalla', 'natura'),
    ],
  },
  {
    label: 'Regali e occasioni',
    icons: [
      i('Gift', 'Regalo', 'regal'),
      i('HandHeart', 'Donazione', 'donazion benefic volontariat offert'),
      i('HandsPraying', 'Preghiera', 'offert-chiesa'),
      i('Church', 'Chiesa', 'chiesa parrocchi matrimoni battesim comunion cresim'),
      i('Cross', 'Croce', 'funeral'),
      i('Handshake', 'Stretta di mano', 'associazion quote tessera'),
      i('Star', 'Stella', 'speciale preferit'),
      i('Calendar', 'Calendario', 'anniversari scadenz'),
    ],
  },
  {
    label: 'Soldi e servizi',
    icons: [
      i('Bank', 'Banca', 'banca commission tasse-e-servizi conto'),
      i('PiggyBank', 'Salvadanaio', 'risparm salvadanai accantonament previdenz pension fondo-pensione'),
      i('Vault', 'Cassaforte', 'depositi'),
      i('ChartLineUp', 'Investimenti', 'investiment fondi azion etf'),
      i('HandCoins', 'Monete in mano', 'prestit rate finanziament'),
      i('Coins', 'Monete', 'contanti spiccioli'),
      i('Money', 'Banconote', 'soldi denaro prelievi'),
      i('CurrencyEur', 'Euro', 'euro'),
      i('Wallet', 'Portafoglio', 'portafogl paypal satispay'),
      i('CreditCard', 'Carta', 'carta credito canone-carta'),
      i('Percent', 'Percentuale', 'interessi percentual sconti'),
      i('Receipt', 'Ricevuta', 'tasse ricevut imposte'),
      i('Invoice', 'Fattura', 'fattur commercialist'),
      i('Calculator', 'Calcolatrice', 'contabilita 730 dichiarazion caf'),
      i('Scales', 'Bilancia', 'avvocat legal'),
      i('Gavel', 'Martelletto', 'multe sanzion tribunal'),
      i('Stamp', 'Timbro', 'bollo marche-da-bollo'),
      i('ShieldCheck', 'Assicurazione', 'assicurazion polizz rc-auto'),
      i('Shield', 'Scudo', 'protezion garanzi'),
      i('UmbrellaSimple', 'Ombrello', 'polizza-vita tutela'),
      i('Lock', 'Lucchetto', 'sicurezz allarm'),
      i('Briefcase', 'Valigetta', 'lavoro professional'),
      i('Folder', 'Cartella', 'document'),
      i('Envelope', 'Busta', 'posta raccomandat'),
      i('ArrowsClockwise', 'Abbonamento', 'abbonament rinnov'),
      i('Repeat', 'Ripeti', 'ricorrent'),
    ],
  },
  {
    label: 'Altro',
    icons: [
      i('Tag', 'Etichetta', ''),
      i('Package', 'Pacco', 'pacchi spedizion amazon online'),
      i('DotsThreeCircle', 'Varie', 'generali varie altro'),
      i('Question', 'Punto di domanda', 'impreviste imprevist'),
      i('Hand', 'Mano', 'mancia manc'),
      i('HandWaving', 'Saluto', 'ospiti'),
      i('Skull', 'Teschio', 'halloween'),
      i('Wind', 'Vento', 'vento'),
    ],
  },
]

export const ICON_KEYS: readonly string[] = ICON_GROUPS.flatMap((g) => g.icons.map((icon) => icon.key))

/** Lowercase words without accents: "Caffè e Bar" → ["caffe", "e", "bar"]. */
export function words(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
}

function matches(meta: IconMeta, query: string[]): number {
  let score = 0
  for (const keyword of meta.words) {
    // Multi-word keywords ("cura-della-persona") match the whole name.
    const parts = keyword.split('-')
    const joined = query.join(' ')
    if (parts.length > 1) {
      if (joined.includes(parts.join(' '))) score += parts.length
    } else {
      const hit = (w: string) => (keyword.length <= 2 ? w === keyword : w.startsWith(keyword))
      // The first word says what the category is ("Assicurazione auto" is insurance).
      if (hit(query[0])) score += 1.5
      else if (query.some(hit)) score += 1
    }
  }
  return score
}

/** The best icon for a category name, or null when nothing fits. */
export function suggestIcon(name: string): string | null {
  const query = words(name)
  if (query.length === 0) return null
  let best: { key: string; score: number } | null = null
  for (const group of ICON_GROUPS) {
    for (const meta of group.icons) {
      const score = matches(meta, query)
      if (score > 0 && (!best || score > best.score)) best = { key: meta.key, score }
    }
  }
  return best?.key ?? null
}

/** Picker search: label or words, by prefix. */
export function iconMatchesSearch(meta: IconMeta, search: string): boolean {
  const query = words(search)
  if (query.length === 0) return true
  const haystack = [...words(meta.label), ...meta.words.flatMap((w) => w.split('-'))]
  // "pizze" finds the stem "pizz"; short stems only match exactly.
  return query.every((q) => haystack.some((h) => h.startsWith(q) || (h.length >= 3 && q.startsWith(h))))
}
