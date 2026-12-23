import { describe, expect, it } from 'vitest'
import type { Expense, Recurring } from '../../src/data/types'
import { merchantKey, merchantTitle } from '../../src/import/merchants'
import { parseBankFile, type Movement, type MovementKind } from '../../src/import/parsers'
import { planImport, type ImportRow } from '../../src/import/plan'
import { matchRecurring, recurringProposals } from '../../src/import/recurring'

// Invented rows in the format of the Crédit Agricole credit card export (no real data).
const CARD = [
  'Data operazione;Carta;Descrizione;Importo;Divisa',
  '18/09/2026;****4321;  MUSEO CIVICO TORINO ;12,00;EUR',
  '12/09/2026;****4321;  EASYJET000ABCDEF FIUMICINO ;85,98;EUR',
  '02/09/2026;****4321;  HTTPS://WWW.TICKETSHOP TRENTO ;30,00;EUR',
  '01/09/2026;****4321;  NEGOZIO RESO ;-10,00;EUR',
].join('\n')

describe('credit card statement', () => {
  it('reads each purchase with its date and card; refunds are not expenses', () => {
    const parsed = parseBankFile(CARD)
    expect(parsed.source).toBe('cartacredito')
    expect(parsed.movements.map((m) => [m.date, m.amountCents, m.kind, m.card])).toEqual([
      ['2026-09-18', 1200, 'purchase', '4321'],
      ['2026-09-12', 8598, 'purchase', '4321'],
      ['2026-09-02', 3000, 'purchase', '4321'],
      ['2026-09-01', 1000, 'income', '4321'],
    ])
  })

  it('cleans shop names written by card terminals', () => {
    expect(merchantTitle('EASYJET000ABCDEF FIUMICINO')).toBe('Easyjet Fiumicino')
    expect(merchantKey('EASYJET000ABCDEF FIUMICINO')).toBe('easyjet fiumicino')
    expect(merchantTitle('HTTPS://WWW.TICKETSHOP TRENTO')).toBe('Ticketshop Trento')
    expect(merchantTitle('WWW.BATTELLI.IT PORTO')).toBe('Battelli Porto')
  })
})

let seq = 0
function row(
  key: string,
  date: string,
  amountCents: number,
  kind: MovementKind = 'debit',
  status: ImportRow['status'] = 'new',
): ImportRow {
  seq += 1
  const movement: Movement = {
    source: 'creditagricole',
    line: seq,
    date,
    amountCents,
    kind,
    merchant: key.toUpperCase(),
    description: key,
    card: null,
  }
  return { ref: `r${seq}`, movement, owner: 'anna', key, title: key.charAt(0).toUpperCase() + key.slice(1), status }
}

const occurrence = (e: Partial<Expense>) =>
  ({
    id: 'occ',
    title: '',
    amountCents: 0,
    date: '',
    categoryId: 'casa',
    subcategoryId: null,
    status: 'pending',
    recurringId: 'rec',
    dueDate: null,
    postponedTo: null,
    importRef: null,
    carId: null,
    odometerKm: null,
    refuel: null,
    carDeadline: null,
    ...e,
  }) as Expense

const recurringOf = (r: Partial<Recurring>) =>
  ({
    id: 'rec',
    title: '',
    amountCents: 0,
    amountType: 'fixed',
    categoryId: 'casa',
    subcategoryId: null,
    ...r,
  }) as Recurring

describe('recurring expenses from the import', () => {
  it('confirms a bill with its real amount and corrects a fixed one', () => {
    const rows = [row('enel energia', '2026-09-14', 9240), row('mutuo banca', '2026-09-03', 65500)]
    const existing = [
      occurrence({ id: 'luce', title: 'Luce Enel', amountCents: 8000, date: '2026-09-10', dueDate: '2026-09-10' }),
      occurrence({
        id: 'mutuo',
        title: 'Mutuo',
        amountCents: 65000,
        date: '2026-09-01',
        dueDate: '2026-09-01',
        status: 'confirmed',
        recurringId: 'rec-mutuo',
      }),
    ]
    const matches = matchRecurring(rows, existing, [recurringOf({ id: 'rec-mutuo', amountCents: 65000 })], () => null)
    expect(matches.map((m) => [m.occurrence.id, m.kind, m.recurring?.id ?? null])).toEqual([
      ['luce', 'confirm', null],
      ['mutuo', 'correct', 'rec-mutuo'],
    ])
    expect(rows.map((r) => r.status)).toEqual(['recurring', 'recurring'])
  })

  it('pairs by category when the names differ, and leaves unrelated rows alone', () => {
    const rows = [row('unipol', '2026-09-27', 20000), row('conad', '2026-09-27', 20000, 'purchase')]
    const existing = [
      occurrence({
        title: 'Polizza vita',
        amountCents: 20000,
        date: '2026-09-25',
        categoryId: 'risparmio',
        status: 'confirmed',
      }),
    ]
    const suggest = (r: ImportRow) => (r.key === 'unipol' ? { categoryId: 'risparmio', subcategoryId: null } : null)
    const matches = matchRecurring(rows, existing, [], suggest)
    // Same amount, paid 2 days after the due date: already in the app, nothing to change.
    expect(matches).toEqual([])
    expect(rows[0]).toMatchObject({ status: 'duplicate', duplicateOf: 'occ' })
    expect(rows[1].status).toBe('new')
  })

  it('recognises short names like "Gas" but not common words', () => {
    const gas = [row('gas sales', '2026-09-30', 4500)]
    const bill = [occurrence({ title: 'Gas', amountCents: 9000, date: '2026-09-30', dueDate: '2026-09-30' })]
    expect(matchRecurring(gas, bill, [], () => null)).toHaveLength(1)
    const fee = [row('canone conto', '2026-09-30', 9000)]
    const other = [occurrence({ title: 'Rata conto deposito', amountCents: 9000, date: '2026-09-30' })]
    expect(matchRecurring(fee, other, [], () => null)).toEqual([])
  })

  it('ignores debits too far from the due date or with an absurd amount', () => {
    const rows = [row('enel', '2026-10-05', 9000), row('enel', '2026-09-12', 90000)]
    const existing = [occurrence({ title: 'Luce Enel', amountCents: 8000, date: '2026-09-10', dueDate: '2026-09-10' })]
    expect(matchRecurring(rows, existing, [], () => null)).toEqual([])
  })

  it('a bill still to confirm is not taken for an expense typed by hand', () => {
    const csv = [
      'Data Op.;Data Val.;Causale;Descrizione;Importo;Divisa',
      "12/09/2026;12/09/2026;PAGAMENTO UTENZE;SDD A : GAS SALES ADDEBITO SDD NUMERO 1;'-80,00;EUR",
    ].join('\n')
    const plan = planImport(
      [{ parsed: parseBankFile(csv), owners: { file: 'anna' } }],
      [occurrence({ title: 'Gas', amountCents: 8000, date: '2026-09-12', dueDate: '2026-09-12' })],
    )
    expect(plan.rows[0].status).toBe('new')
  })

  it('proposes shops charged every month as recurring expenses', () => {
    const rows = [
      ...['2026-06-12', '2026-07-12', '2026-08-13', '2026-09-12'].map((d) => row('wind tre', d, 2699)),
      ...['2026-05-03', '2026-07-04', '2026-09-03'].map((d, i) => row('acqua', d, 3000 + i * 500)),
      // Twice in a month: a shop, not a bill.
      ...['2026-07-01', '2026-07-20', '2026-08-01', '2026-09-01'].map((d) => row('conad', d, 1500, 'purchase')),
      // Already a recurring expense.
      ...['2026-07-05', '2026-08-05', '2026-09-05'].map((d) => row('netflix', d, 699, 'purchase')),
      // Said "Non è ricorrente".
      ...['2026-07-09', '2026-08-09', '2026-09-09'].map((d) => row('palestra', d, 4000, 'purchase')),
    ]
    const proposals = recurringProposals(rows, [recurringOf({ title: 'Netflix' })], () => null, new Set(['palestra']))
    expect(proposals).toEqual([
      {
        key: 'acqua',
        title: 'Acqua',
        frequency: 'bimonthly',
        dayOfMonth: 3,
        amountType: 'variable',
        amountCents: 4000,
        count: 3,
        startDate: '2026-11-03',
      },
      {
        key: 'wind tre',
        title: 'Wind tre',
        frequency: 'monthly',
        dayOfMonth: 12,
        amountType: 'fixed',
        amountCents: 2699,
        count: 4,
        startDate: '2026-10-12',
      },
    ])
  })
})
