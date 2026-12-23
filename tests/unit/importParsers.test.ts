import { describe, expect, it } from 'vitest'
import type { Category, Expense } from '../../src/data/types'
import { parseCsv } from '../../src/import/csv'
import { categoryForHints, merchantKey, merchantTitle, productHints } from '../../src/import/merchants'
import {
  centsFromText,
  dateFromItalian,
  isAmazonOrders,
  parseAmazonOrders,
  parseBankFile,
  UnknownFormatError,
} from '../../src/import/parsers'
import { amazonCompletions, groupByShop, isAmazonOrderKey, planImport, suggestCategory } from '../../src/import/plan'

// Invented rows in the exact formats of the real exports (no real data).
const CREDIT_AGRICOLE = [
  'Data Op.;Data Val.;Causale;Descrizione;Importo;Divisa',
  "29/09/2026;27/09/2026;PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL 27/09/26 ORE 22:06 C/O CONAD 1234 MILANO ITA;'-12,20;EUR",
  "28/09/2026;28/09/2026;PAGAMENTO UTENZE;SDD A : ILIAD ADDEBITO SDD NUMERO 1000000001;'-9,99;EUR",
  "28/09/2026;28/09/2026;PAGAMENTO UTENZE;SDD A : PAYPAL EUROPE S.A.R.L. ET CIE S.C.A 1000000000002/PAYPAL ADDEBITO SDD NUMERO 1;'-9,00;EUR",
  '25/09/2026;25/09/2026;ACCREDITO EMOLUMENTI               ;ORD:DITTA ROSSI DT.ORD:000000 DESCR.OPERAZIONE SCT:STIPENDIO;1.500,00;EUR',
  "09/09/2026;08/09/2026;COMMISSIONI/SPESE;CANONE MENSILE CARTA CA DEBIT VISA N. ****1234;'-2,00;EUR",
  "01/09/2026;01/09/2026;DISPOSIZIONE DI PAGAMENTO;00001 ROSSI MARIO 000000000000003 BROKER SRL V/ORDINE E CONTO DESCR.OPERAZIONE SCT:RICARICA SCALABLE;'-500,00;EUR",
  "20/08/2026;20/08/2026;PAG. PER UTILIZZO CARTE CREDITO   ;SDD A : NEXI S.P.A. CORSO SEMP ADDEBITO SPESE CARTA DI CREDITO ESTRATTO CONTO DEL : 31/07/2026;'-90,00;EUR",
  "09/07/2026;09/07/2026;PRELIEVO NOSTRO SPORTELLO AUTOM.;PREL. CON CARTA 11111111 DEL 09/07/26 ORE 16.50 SPORT. 1;'-50,00;EUR",
  "21/05/2026;21/05/2026;PAGAMENTO TRAMITE POS;POS CARTA 11111111 DEL 20/05/26 ORE 16.33 C/O 000000000004 PARRUCCHIERA ANNA - MILANO;'-53,93;EUR",
].join('\r\n')

const BANCA_ETICA = [
  'Data contabile,Valuta,Dare,Avere,Divisa,Causale,Descrizione',
  '30/09/2026,30/09/2026,-45.00,,EUR,TE,ADDEBITO DIRETTO CORE RCUR Prg.Car.: 000000000000005 00A0000000000000000006 Gas Sales - F000007/2026',
  '28/09/2026,24/09/2026,-54.00,,EUR,(2,Pagamenti paesi UE DEL 24/09/26 IN ITALIA A MONZA Valuta EUR Paese Italia C/O PIZZA NAPOLI CARTA N. 400000******1111 - CIRCUITO VISA',
  '28/09/2026,24/09/2026,-54.00,,EUR,(2,Pagamenti paesi UE DEL 24/09/26 IN ITALIA A MONZA Valuta EUR Paese Italia C/O PIZZA NAPOLI CARTA N. 400000******1111 - CIRCUITO VISA',
  '27/09/2026,26/09/2026,-7.10,,EUR,(2,Pagamenti paesi UE DEL 26/09/26 IN ITALIA A MILANO Valuta EUR Paese Italia C/O BAR CENTRALE CARTA N. 400000******2222 - CIRCUITO VISA',
  '01/09/2026,01/09/2026,-600.00,,EUR,TP,DISPOSIZIONE PERIODICA CONTINUATIVA MARIO BIANCHI Bonifico Disposto in: Accentrato',
  '01/09/2026,01/09/2026,-200.00,,EUR,6N,SOTTOSCRIZIONE FONDI COMUNI IT0000000000 ETICA BILANCIATO',
  '30/08/2026,30/08/2026,,700.00,EUR,48,BONIFICO A VOSTRO FAVORE ROSSI MARIA IND.ORD.: VIA ROMA 1',
  '15/08/2026,15/08/2026,-0.25,,EUR,49,COMMISSIONE SU BONIFICI ',
].join('\n')

const PAYPAL = [
  '﻿"Data","Ora","Fuso orario","Descrizione","Valuta","Lordo ","Tariffa ","Netto","Saldo","Codice transazione","Indirizzo email mittente","Nome","Nome banca","Conto bancario","Importo per spedizione e imballaggio","IVA","N. fattura pro-forma","Codice transazione di riferimento"',
  '"13/5/2026","08:54:00","Europe/Berlin","Pagamento Express Checkout","EUR","-100,00","0,00","-100,00","-100,00","PAY1","a@b.c","Negozio Foto","","","0,00","0,00","",""',
  '"13/5/2026","08:54:00","Europe/Berlin","Bonifico bancario sul conto PayPal","EUR","100,00","0,00","100,00","0,00","FUND1","","","","","0,00","0,00","","PAY1"',
  '"27/5/2026","14:36:10","Europe/Berlin","Rimborso di pagamento","EUR","5,00","0,00","5,00","5,00","REF1","a@b.c","Negozio Foto","","","0,00","0,00","","PAY1"',
  '"1/6/2026","11:11:53","Europe/Berlin","Pagamento da cellulare","EUR","-15,00","0,00","-15,00","-10,00","P2P1","x@y.z","Luca Verdi","","","0,00","0,00","",""',
  '"2/6/2026","11:30:26","Europe/Berlin","Pagamento da cellulare","EUR","122,70","0,00","122,70","112,70","IN1","x@y.z","Luca Verdi","","","0,00","0,00","",""',
  '"21/4/2026","08:44:32","Europe/Berlin","Pagamento preautorizzato utenza","USD","-60,99","0,00","-60,99","-60,99","USD1","s@h.com","Astro App","","","0,00","0,00","",""',
  '"21/4/2026","08:44:32","Europe/Berlin","Conversione di valuta generica","USD","60,99","0,00","60,99","0,00","CONV1","","","","","0,00","0,00","","USD1"',
  '"21/4/2026","08:44:32","Europe/Berlin","Conversione di valuta generica","EUR","-54,03","0,00","-54,03","0,00","CONV2","","","","","0,00","0,00","","USD1"',
  '"11/6/2026","08:42:10","Europe/Berlin","Blocco conto per autorizzazione aperta","EUR","-18,97","0,00","-18,97","0,00","HOLD","","","","","0,00","0,00","","X"',
].join('\n')

describe('bank export parsing', () => {
  it('reads CSV fields with quotes and separators', () => {
    expect(parseCsv('a;"b;c";"d ""e"""\r\n1;2;3', ';')).toEqual([
      ['a', 'b;c', 'd "e"'],
      ['1', '2', '3'],
    ])
  })

  it('reads Italian dates and amounts', () => {
    expect(dateFromItalian('7/9/2026')).toBe('2026-09-07')
    expect(dateFromItalian('27/09/26')).toBe('2026-09-27')
    expect(dateFromItalian('32/01/2026')).toBeNull()
    expect(centsFromText("'-1.234,56", ',')).toBe(-123456)
    expect(centsFromText('-12.20', '.')).toBe(-1220)
  })

  it('recognises Crédit Agricole: purchase date, shop, what is not an expense', () => {
    const file = parseBankFile(CREDIT_AGRICOLE)
    expect(file.source).toBe('creditagricole')
    const [pos, iliad, paypal, salary, fee, invest, credit, cash, pos2] = file.movements
    expect(pos).toMatchObject({
      date: '2026-09-27',
      amountCents: 1220,
      kind: 'purchase',
      merchant: 'CONAD 1234 MILANO',
      card: '1234',
    })
    expect(iliad).toMatchObject({ kind: 'debit', merchant: 'ILIAD' })
    expect(paypal.kind).toBe('paypal')
    expect(salary).toMatchObject({ kind: 'income', amountCents: 150000 })
    expect(fee).toMatchObject({ kind: 'fee', merchant: 'Crédit Agricole' })
    expect(invest.kind).toBe('investment')
    expect(credit.kind).toBe('creditCard')
    expect(cash.kind).toBe('cash')
    expect(pos2).toMatchObject({ date: '2026-05-20', merchant: 'PARRUCCHIERA ANNA' })
  })

  it('recognises Banca Etica: codes, cards, standing orders', () => {
    const file = parseBankFile(BANCA_ETICA)
    expect(file.source).toBe('bancaetica')
    const [gas, pizza, , bar, rent, fund, income, fee] = file.movements
    expect(gas).toMatchObject({ kind: 'debit', merchant: 'Gas Sales', amountCents: 4500 })
    expect(pizza).toMatchObject({ date: '2026-09-24', merchant: 'PIZZA NAPOLI', card: '1111' })
    expect(bar.card).toBe('2222')
    expect(rent).toMatchObject({ kind: 'debit', merchant: 'MARIO BIANCHI' })
    expect(fund.kind).toBe('investment')
    expect(income.kind).toBe('income')
    expect(fee).toMatchObject({ kind: 'fee', merchant: 'Banca Etica' })
  })

  it('recognises PayPal: refunds net out, dollars become euros, technical rows go', () => {
    const file = parseBankFile(PAYPAL)
    expect(file.source).toBe('paypal')
    const out = file.movements.filter((m) => m.kind !== 'income')
    expect(out.map((m) => [m.merchant, m.amountCents, m.kind])).toEqual([
      ['Negozio Foto', 9500, 'purchase'],
      ['Luca Verdi', 1500, 'person'],
      ['Astro App', 5403, 'purchase'],
    ])
  })

  it('recognises Satispay: payments, pagoPA, money received and top-ups', () => {
    const csv = [
      "Data,Nome,Descrizione,Importo,Tipo,Stato,Disponibilità,Disponibilità dopo la transazione,ID (Comunicalo all'Assistenza Clienti in caso di problemi)",
      '24/09/2026 22:02,Luca V.,@lucav,"€4,00",👤 da una Persona,✅ Approvato,"€4,00","€78,70",id-1',
      '24/08/2026 14:50,Anna B.,@annab,"-€22,00",👤 a una Persona,✅ Approvato,"-€22,00","€74,70",id-2',
      '26/05/2026 19:06,Bollo Auto,,"-€150,00",🏛️ PagoPA,✅ Approvato,"-€150,00","€80,50",id-3',
      '01/06/2026 01:19,Ricarica Satispay,(IT*****1234),"€119,50",🏦 Dalla Banca,✅ Approvato,"€119,50","€322,70",id-4',
      '12/05/2026 12:00,Bar Sport,,"-€3,20",🏪 Negozio,✅ Approvato,"-€3,20","€90,00",id-5',
      '26/02/2026 17:24,Carla V.,,"-€10,00",👤 a una Persona,❌ Annullato,"-€10,00","€228,70",id-6',
    ].join('\n')
    const parsed = parseBankFile(csv)
    expect(parsed.source).toBe('satispay')
    expect(parsed.movements.map((m) => [m.date, m.amountCents, m.kind, m.merchant, m.code])).toEqual([
      ['2026-09-24', 400, 'income', 'Luca V.', 'id-1'],
      ['2026-08-24', 2200, 'person', 'Anna B.', 'id-2'],
      ['2026-05-26', 15000, 'debit', 'Bollo Auto', 'id-3'],
      ['2026-06-01', 11950, 'ignored', 'Ricarica Satispay', 'id-4'],
      ['2026-05-12', 320, 'purchase', 'Bar Sport', 'id-5'],
    ])
    const plan = planImport([{ parsed, owners: { file: 'anna' } }], [])
    expect(plan.rows.map((r) => [r.ref, r.title])).toEqual([
      ['satispay:id-2', 'Anna B.'],
      ['satispay:id-3', 'Bollo auto'],
      ['satispay:id-5', 'Bar Sport'],
    ])
  })

  it('refuses other files', () => {
    expect(() => parseBankFile('nome,cognome\nmario,rossi')).toThrow(UnknownFormatError)
  })
})

describe('shops', () => {
  it('makes keys and titles', () => {
    expect(merchantKey('CONAD 9480')).toBe('conad')
    expect(merchantTitle('COIL MILANO DUOMO')).toBe('Coil Milano Duomo')
    expect(merchantTitle('AMAZON +10000000000')).toBe('Amazon')
    expect(merchantTitle('UNIPOLSAI ASSICURAZIONI SPA')).toBe('Unipolsai Assicurazioni')
  })
})

describe('import plan', () => {
  const cat = (id: string, name: string, parentId: string | null = null) => ({ id, name, parentId }) as Category
  const cats = [
    cat('spesa', 'Spesa e Alimentari'),
    cat('spesa-super', 'Supermercato', 'spesa'),
    cat('abb', 'Abbonamenti'),
    cat('abb-sim', 'Sim', 'abb'),
    cat('tempo', 'Tempo libero'),
    cat('tempo-rist', 'Ristorante', 'tempo'),
  ]
  const context = {
    mains: cats.filter((c) => c.parentId === null),
    subcategoriesOf: (id: string) => cats.filter((c) => c.parentId === id),
    categoryById: new Map(cats.map((c) => [c.id, c])),
  }
  const expense = (e: Partial<Expense>) =>
    ({ id: 'x', title: '', amountCents: 0, date: '', status: 'confirmed', importRef: null, ...e }) as Expense

  it('drops income and investments, leaves PayPal/cash/credit card off, finds owners by card', () => {
    const plan = planImport(
      [
        { parsed: parseBankFile(CREDIT_AGRICOLE), owners: { file: 'anna' } },
        { parsed: parseBankFile(BANCA_ETICA), owners: { file: 'anna', cards: { '2222': 'marco' } } },
      ],
      [],
    )
    expect(plan.skipped).toEqual({ income: 2, investment: 2 })
    expect(
      plan.rows
        .filter((r) => r.status === 'off')
        .map((r) => r.movement.kind)
        .sort(),
    ).toEqual(['cash', 'creditCard', 'paypal'])
    expect(plan.rows.find((r) => r.key === 'bar centrale')?.owner).toBe('marco')
    // Two identical pizzas stay two, with different fingerprints.
    const pizzas = plan.rows.filter((r) => r.key === 'pizza napoli')
    expect(pizzas).toHaveLength(2)
    expect(new Set(pizzas.map((r) => r.ref)).size).toBe(2)
  })

  it('finds what was imported before or typed by hand', () => {
    const first = planImport([{ parsed: parseBankFile(CREDIT_AGRICOLE), owners: { file: 'anna' } }], [])
    const conadRef = first.rows.find((r) => r.key === 'conad')?.ref
    const again = planImport(
      [{ parsed: parseBankFile(CREDIT_AGRICOLE), owners: { file: 'anna' } }],
      [
        expense({ id: 'imp', importRef: conadRef, amountCents: 1220, date: '2026-09-27' }),
        expense({ id: 'hand', title: 'Iliad', amountCents: 999, date: '2026-09-26' }),
      ],
    )
    expect(again.rows.find((r) => r.key === 'conad')?.status).toBe('imported')
    expect(again.rows.find((r) => r.key === 'iliad')).toMatchObject({ status: 'duplicate', duplicateOf: 'hand' })
  })

  it('proposes categories: learned rule, then dictionary by name, then history', () => {
    const plan = planImport([{ parsed: parseBankFile(CREDIT_AGRICOLE), owners: { file: 'anna' } }], [])
    const row = (key: string) => plan.rows.find((r) => r.key === key)!
    expect(suggestCategory(row('conad'), new Map(), context, [])).toEqual({
      categoryId: 'spesa',
      subcategoryId: 'spesa-super',
    })
    expect(suggestCategory(row('iliad'), new Map(), context, [])).toEqual({
      categoryId: 'abb',
      subcategoryId: 'abb-sim',
    })
    const rules = new Map([['conad', { key: 'conad', categoryId: 'tempo', subcategoryId: null, title: 'Conad' }]])
    expect(suggestCategory(row('conad'), rules, context, [])).toEqual({ categoryId: 'tempo', subcategoryId: null })
    const history = [expense({ title: 'Parrucchiera Anna', categoryId: 'tempo', subcategoryId: 'tempo-rist' })]
    expect(suggestCategory(row('parrucchiera anna'), new Map(), context, history)).toEqual({
      categoryId: 'tempo',
      subcategoryId: 'tempo-rist',
    })
    expect(categoryForHints(['nessuna'], context.mains, context.subcategoriesOf)).toBeNull()
  })

  it('groups by shop, biggest first', () => {
    const plan = planImport([{ parsed: parseBankFile(BANCA_ETICA), owners: { file: 'anna' } }], [])
    const groups = groupByShop(plan.rows.filter((r) => r.status === 'new'))
    expect(groups[0]).toMatchObject({ key: 'mario bianchi', totalCents: 60000 })
    expect(groups.find((g) => g.key === 'pizza napoli')?.rows).toHaveLength(2)
  })
})

describe('Amazon orders', () => {
  const AMAZON = [
    '﻿orderId,orderPlaced,total,paymentMethod,shipToName,shipmentStatus,trackingUrl,orderDetailsUrl,invoiceUrl,returnStatus,refundAmount,refundDate,taxAmount,vatAmount,vatNumber,itemTitles',
    '111-1,19 September 2026,€15.98,,Mario Rossi,Delivered,,,,,,,,,,"Quaderni a righe grandi, cartoleria"',
    '111-2,9 January 2026,€164.32,,Mario Rossi,Delivered,,,,,,,,,,Marca Portable SSD - 2 TB',
    '111-3,9 January 2026,€1.16,,Mario Rossi,Delivered,,,,,,,,,,Mensola da Muro',
    '111-4,8 July 2026,,,,Cancelled,,,,,,,,,,Libro annullato',
    'TOTALS,,,,,,,,,,,,,,,3 orders',
  ].join('\n')
  const BANK = [
    'Data Op.;Data Val.;Causale;Descrizione;Importo;Divisa',
    "23/09/2026;21/09/2026;PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL 21/09/26 ORE 07:32 C/O AMZN Mktp IT AMZN.COM/BILL LUX;'-15,98;EUR",
    "12/01/2026;10/01/2026;PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL 10/01/26 ORE 07:32 C/O AMAZON +10000000000 LUX;'-165,48;EUR",
    "12/02/2026;10/02/2026;PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL 10/02/26 ORE 07:32 C/O AMAZON +10000000000 LUX;'-9,99;EUR",
  ].join('\n')

  it('reads the order history', () => {
    const orders = parseAmazonOrders(AMAZON)
    expect(isAmazonOrders(AMAZON)).toBe(true)
    expect(orders.map((o) => [o.id, o.date, o.totalCents])).toEqual([
      ['111-1', '2026-09-19', 1598],
      ['111-2', '2026-01-09', 16432],
      ['111-3', '2026-01-09', 116],
    ])
  })

  it('names each charge after its order, also two orders charged together', () => {
    const plan = planImport([{ parsed: parseBankFile(BANK), owners: { file: 'anna' } }], [], {
      amazonOrders: parseAmazonOrders(AMAZON),
    })
    const byAmount = (cents: number) => plan.rows.find((r) => r.movement.amountCents === cents)!
    expect(byAmount(1598)).toMatchObject({ key: 'amazon 111-1', title: 'Amazon · Quaderni a righe grandi' })
    expect(byAmount(16548).amazon?.orders).toEqual(['111-2', '111-3'])
    expect(byAmount(16548).title).toBe('Amazon · Marca Portable SSD')
    expect(byAmount(999).key).toBe('amazon')
    expect(byAmount(999).amazon).toBeUndefined()
    expect(isAmazonOrderKey('amazon 111-1')).toBe(true)
    expect(isAmazonOrderKey('amazon')).toBe(false)
    expect(productHints(['Marca Portable SSD'])).toContain('tecnolog')
  })

  it('imports the credit card debit when asked (a "Carta di credito" category exists)', () => {
    const file = parseBankFile(CREDIT_AGRICOLE)
    const off = planImport([{ parsed: file, owners: { file: 'anna' } }], [])
    const on = planImport([{ parsed: file, owners: { file: 'anna' } }], [], { include: ['creditCard'] })
    const card = (p: typeof on) => p.rows.find((r) => r.movement.kind === 'creditCard')
    expect(card(off)?.status).toBe('off')
    expect(card(on)).toMatchObject({ status: 'new', title: 'Carta di credito Nexi' })
    // Debit cards without asterisks ("CARTA 11111111"): the last four digits.
    expect(on.rows.find((r) => r.movement.kind === 'cash')?.movement.card).toBe('1111')
  })
})

describe('completing Amazon expenses already in the app', () => {
  const AMAZON = [
    'orderId,orderPlaced,total,paymentMethod,shipToName,shipmentStatus,trackingUrl,orderDetailsUrl,invoiceUrl,returnStatus,refundAmount,refundDate,taxAmount,vatAmount,vatNumber,itemTitles',
    '222-1,19 September 2026,€12.49,,,,,,,,,,,,,Marca Lenti a Contatto Giornaliere',
    '222-2,4 September 2026,€20.00,,,,,,,,,,,,,Regalo per Luca',
  ].join('\n')
  const BANK = [
    'Data Op.;Data Val.;Causale;Descrizione;Importo;Divisa',
    "23/09/2026;21/09/2026;PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL 21/09/26 ORE 07:32 C/O AMZN Mktp IT AMZN.COM/BILL LUX;'-12,49;EUR",
    "07/09/2026;06/09/2026;PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL 06/09/26 ORE 07:32 C/O AMAZON +10000000000 LUX;'-20,00;EUR",
  ].join('\n')
  const cats = [
    { id: 'salute', name: 'Salute', parentId: null },
    { id: 'salute-ottico', name: 'Ottico', parentId: 'salute' },
    { id: 'generali', name: 'Generali', parentId: null },
  ] as Category[]
  const context = {
    mains: cats.filter((c) => c.parentId === null),
    subcategoriesOf: (id: string) => cats.filter((c) => c.parentId === id),
    categoryById: new Map(cats.map((c) => [c.id, c])),
  }
  const parsed = parseBankFile(BANK)
  const first = planImport([{ parsed, owners: { file: 'anna' } }], [])
  const lensRef = first.rows.find((r) => r.movement.amountCents === 1249)!.ref

  it('completes a generic imported expense and keeps a title typed by hand', () => {
    const existing = [
      {
        id: 'imp',
        title: 'Amazon',
        note: '',
        amountCents: 1249,
        date: '2026-09-21',
        categoryId: 'generali',
        subcategoryId: null,
        status: 'confirmed',
        importRef: lensRef,
      },
      {
        id: 'hand',
        title: 'Regalo Luca',
        note: '',
        amountCents: 2000,
        date: '2026-09-06',
        categoryId: 'generali',
        subcategoryId: null,
        status: 'confirmed',
        importRef: null,
        carId: null,
        odometerKm: null,
        refuel: null,
        carDeadline: null,
      },
    ] as Expense[]
    const plan = planImport([{ parsed, owners: { file: 'anna' } }], existing, {
      amazonOrders: parseAmazonOrders(AMAZON),
    })
    const done = amazonCompletions(plan.rows, existing, context)
    const lens = done.find((c) => c.expense.id === 'imp')!
    expect(lens).toMatchObject({
      title: 'Amazon · Marca Lenti a Contatto',
      note: 'Marca Lenti a Contatto Giornaliere',
      suggestion: { categoryId: 'salute', subcategoryId: 'salute-ottico' },
    })
    const gift = done.find((c) => c.expense.id === 'hand')!
    expect(gift).toMatchObject({ title: null, note: 'Regalo per Luca', suggestion: null })
  })

  it('has nothing to do when the expense is already complete', () => {
    const existing = [
      {
        id: 'imp',
        title: 'Amazon · Marca Lenti a Contatto',
        note: 'Marca Lenti a Contatto Giornaliere',
        amountCents: 1249,
        date: '2026-09-21',
        categoryId: 'salute',
        subcategoryId: 'salute-ottico',
        status: 'confirmed',
        importRef: lensRef,
      },
    ] as Expense[]
    const plan = planImport([{ parsed, owners: { file: 'anna' } }], existing, {
      amazonOrders: parseAmazonOrders(AMAZON),
    })
    expect(amazonCompletions(plan.rows, existing, context).filter((c) => c.expense.id === 'imp')).toEqual([])
  })
})
