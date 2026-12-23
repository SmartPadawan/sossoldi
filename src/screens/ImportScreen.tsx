import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, FileArrowUpIcon, XIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCurrentUser } from '../auth/auth-context'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Avatar } from '../components/Avatar'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { Screen } from '../components/Screen'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { useData } from '../data/data-context'
import { expensesBetween, loadImportRules, writeImport, type ImportChange, type ImportedExpense } from '../data/imports'
import { sumCents } from '../data/selectors'
import { refreshedEstimate, type ConfirmedBill } from '../data/recurring'
import type { Category, Expense, Recurring } from '../data/types'
import { BulkEditSheet } from '../expenses/BulkEditSheet'
import { decodeBankFile } from '../import/csv'
import type { Suggestion } from '../import/merchants'
import {
  isAmazonOrders,
  parseAmazonOrders,
  parseBankFile,
  UnknownFormatError,
  type AmazonOrder,
  type ParsedFile,
} from '../import/parsers'
import {
  amazonCompletions,
  groupByShop,
  isAmazonOrderKey,
  planImport,
  suggestCategory,
  type ImportRow,
  type ImportRule,
  type Owners,
  type ShopGroup,
} from '../import/plan'
import { matchRecurring, recurringProposals, type RecurringMatch, type RecurringProposal } from '../import/recurring'
import { addDaysYmd, formatDayMonth } from '../lib/dates'
import { RecurringEditSheet } from '../recurring/RecurringEditSheet'
import { normalizeText } from '../lib/text'
import { formatCents } from '../lib/money'
import styles from './ImportScreen.module.css'

interface ChosenFile {
  name: string
  parsed: ParsedFile
  owners: Owners
}

interface Review {
  files: string[]
  rows: ImportRow[]
  skipped: number
  rules: Map<string, ImportRule>
  existing: Expense[]
  /** Bank rows that pay a recurring expense already in the app. */
  matches: RecurringMatch[]
  /** Shops charged regularly, to turn into recurring expenses. */
  proposals: RecurringProposal[]
  /** About the monthly credit card debit, when the card statement is (or was) imported. */
  cardNote: string | null
}

const ALL_LEFT = '*'

/** Who each card is, remembered on this phone ("…1234" → Anna). */
const OWNERS_KEY = 'sossoldi:import-card-owners'

function rememberedOwners(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(OWNERS_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

function rememberOwner(card: string, uid: string) {
  try {
    localStorage.setItem(OWNERS_KEY, JSON.stringify({ ...rememberedOwners(), [card]: uid }))
  } catch {
    // Private mode: just not remembered.
  }
}

/** Shops the user said are not recurring ("Non è ricorrente"), on this phone. */
const NOT_RECURRING_KEY = 'sossoldi:import-not-recurring'

function notRecurring(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(NOT_RECURRING_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

function rememberNotRecurring(key: string) {
  try {
    localStorage.setItem(NOT_RECURRING_KEY, JSON.stringify([...notRecurring(), key]))
  } catch {
    // Private mode: proposed again next time.
  }
}

function cardsOf(parsed: ParsedFile): string[] {
  return [...new Set(parsed.movements.map((m) => m.card).filter((c): c is string => c !== null))].sort()
}

/** Altro › Importa estratti conto: files → owners → review by shop → import. */
export function ImportScreen() {
  const user = useCurrentUser()
  const { members, today, mainCategories, subcategoriesOf, categoryById, recurring, outOfTotals } = useData()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<ChosenFile[]>([])
  const [amazon, setAmazon] = useState<{ name: string; orders: AmazonOrder[] } | null>(null)
  const [review, setReview] = useState<Review | null>(null)
  const [busy, setBusy] = useState(false)
  const people = [...members.values()]

  async function addFiles(list: FileList | null) {
    for (const file of Array.from(list ?? [])) {
      try {
        const text = decodeBankFile(await file.arrayBuffer())
        if (isAmazonOrders(text)) {
          setAmazon({ name: file.name, orders: parseAmazonOrders(text) })
          continue
        }
        const parsed = parseBankFile(text)
        // Owners chosen last time for these cards; a one-card file belongs to its card's owner.
        const known = rememberedOwners()
        const cards = Object.fromEntries(cardsOf(parsed).flatMap((c) => (known[c] ? [[c, known[c]]] : [])))
        const only = cardsOf(parsed).length === 1 ? known[cardsOf(parsed)[0]] : undefined
        setFiles((current) => [
          ...current.filter((f) => f.name !== file.name),
          { name: file.name, parsed, owners: { file: only ?? user.uid, cards } },
        ])
      } catch (error) {
        console.warn('Import file rejected', error)
        showToast(
          fill(error instanceof UnknownFormatError ? copy.bankImport.unknownFile : copy.bankImport.unreadable, {
            nome: file.name,
          }),
          'error',
        )
      }
    }
  }

  function setOwner(name: string, card: string | null, uid: string) {
    const file = files.find((f) => f.name === name)
    const only = file && cardsOf(file.parsed).length === 1 ? cardsOf(file.parsed)[0] : null
    if (card ?? only) rememberOwner((card ?? only) as string, uid)
    setFiles((current) =>
      current.map((f) =>
        f.name !== name
          ? f
          : card
            ? { ...f, owners: { ...f.owners, cards: { ...f.owners.cards, [card]: uid } } }
            : { ...f, owners: { ...f.owners, file: uid } },
      ),
    )
  }

  async function analyze() {
    if (!navigator.onLine) {
      showToast(copy.bankImport.offline, 'error')
      return
    }
    setBusy(true)
    try {
      const from = files.map((f) => f.parsed.from).sort()[0] ?? today
      const to =
        files
          .map((f) => f.parsed.to)
          .sort()
          .reverse()[0] ?? today
      // A little wider: bills due just before or after the files' period.
      const [rules, existing] = await Promise.all([
        loadImportRules(),
        expensesBetween(addDaysYmd(from, -12), addDaysYmd(to, 12)),
      ])
      const all = [...mainCategories, ...mainCategories.flatMap((c) => subcategoriesOf(c.id))]
      const cardCategory = all.find((c) => normalizeText(c.name).includes('carta di credito'))
      // outOfTotals already holds the subcategories of a main category out of totals.
      const cardOut = cardCategory !== undefined && outOfTotals.has(cardCategory.id)
      // The card statement has each purchase: then the monthly debit would count them twice.
      const statement =
        files.some((f) => f.parsed.source === 'cartacredito') ||
        existing.some((e) => e.importRef?.startsWith('cartacredito:'))
      // A category named "Carta di credito": the monthly debit goes there instead of being left out,
      // unless the card statement is imported too and that category still counts in the totals.
      const includeDebit = cardCategory !== undefined && (!statement || cardOut)
      const plan = planImport(
        files.map((f) => ({ parsed: f.parsed, owners: f.owners })),
        existing,
        { amazonOrders: amazon?.orders, include: includeDebit ? ['creditCard'] : [] },
      )
      const context = { mains: mainCategories, subcategoriesOf, categoryById }
      const suggest = (row: ImportRow) => suggestCategory(row, rules, context, existing)
      const matches = matchRecurring(plan.rows, existing, recurring, suggest)
      const proposals = recurringProposals(plan.rows, recurring, suggest, notRecurring())
      let cardNote: string | null = null
      if (statement && cardCategory && !cardOut) {
        const debits = existing.filter(
          (e) => e.status === 'confirmed' && (e.categoryId === cardCategory.id || e.subcategoryId === cardCategory.id),
        )
        cardNote = debits.length
          ? fill(copy.bankImport.cardDebitsInApp, {
              n: debits.length,
              importo: formatCents(sumCents(debits)),
              categoria: cardCategory.name,
            })
          : copy.bankImport.cardDebitsOff
      }
      const skipped = Object.values(plan.skipped).reduce((a, b) => a + (b ?? 0), 0)
      setReview({
        files: [...files.map((f) => f.name), ...(amazon ? [amazon.name] : [])],
        rows: plan.rows,
        skipped,
        rules,
        existing,
        matches,
        proposals,
        cardNote,
      })
    } catch (error) {
      console.warn('Import analysis failed', error)
      showToast(copy.bankImport.failed, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <Link to="/altro" className={styles.back}>
        <CaretLeftIcon size={20} aria-hidden="true" />
        {copy.bankImport.back}
      </Link>
      <h1 className={styles.title}>{copy.bankImport.title}</h1>

      {review ? (
        <ReviewStep
          review={review}
          onDone={(n, completed, recurringDone) => {
            const message = n ? fill(copy.bankImport.done, { n }) : ''
            const extra = completed ? fill(copy.bankImport.completed, { n: completed }) : ''
            const bills = recurringDone ? fill(copy.bankImport.recurringDone, { n: recurringDone }) : ''
            showToast([message, extra, bills].filter(Boolean).join(' '), 'success')
            void navigate('/movimenti')
          }}
        />
      ) : (
        <>
          <p className={styles.intro}>{copy.bankImport.intro}</p>
          <ul className={styles.files}>
            {files.map((f) => (
              <li key={f.name} className={styles.card}>
                <div className={styles.fileHead}>
                  <span className={styles.fileText}>
                    <strong>{copy.bankImport.sources[f.parsed.source]}</strong>
                    <span className={styles.muted}>
                      {f.name} ·{' '}
                      {fill(copy.bankImport.fileSummary, {
                        n: f.parsed.movements.length,
                        dal: formatDayMonth(f.parsed.from, today),
                        al: formatDayMonth(f.parsed.to, today),
                      })}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={`${copy.bankImport.remove} ${f.name}`}
                    onClick={() => setFiles((current) => current.filter((x) => x.name !== f.name))}
                  >
                    <XIcon size={20} aria-hidden="true" />
                  </button>
                </div>
                {/* A file with several cards (a shared account): who owns each card. */}
                {(cardsOf(f.parsed).length > 1 ? cardsOf(f.parsed) : [null]).map((card) => {
                  const current = card ? (f.owners.cards?.[card] ?? f.owners.file) : f.owners.file
                  return (
                    <div key={card ?? 'file'} className={styles.owner}>
                      <span className={styles.label}>
                        {card ? fill(copy.bankImport.cardOwner, { carta: card }) : copy.bankImport.owner}
                      </span>
                      <div className={styles.chips}>
                        {people.map((m) => (
                          <Chip key={m.uid} selected={current === m.uid} onClick={() => setOwner(f.name, card, m.uid)}>
                            {m.displayName}
                          </Chip>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </li>
            ))}
          </ul>
          {amazon && (
            <div className={styles.card}>
              <div className={styles.fileHead}>
                <span className={styles.fileText}>
                  <strong>{copy.bankImport.amazonTitle}</strong>
                  <span className={styles.muted}>
                    {amazon.name} · {fill(copy.bankImport.amazonSummary, { n: amazon.orders.length })}
                  </span>
                </span>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={`${copy.bankImport.remove} ${amazon.name}`}
                  onClick={() => setAmazon(null)}
                >
                  <XIcon size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv,text/comma-separated-values"
            multiple
            className="visually-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              void addFiles(event.target.files)
              event.target.value = ''
            }}
          />
          <Button variant={files.length ? 'soft' : 'primary'} onClick={() => input.current?.click()}>
            <FileArrowUpIcon size={20} aria-hidden="true" />
            {files.length ? copy.bankImport.chooseMore : copy.bankImport.choose}
          </Button>
          {files.length === 0 && amazon && <p className={styles.muted}>{copy.bankImport.amazonAlone}</p>}
          {files.length > 0 && (
            <Button block onClick={() => void analyze()} disabled={busy} aria-busy={busy}>
              {busy ? copy.bankImport.analyzing : copy.bankImport.analyze}
            </Button>
          )}
          <p className={styles.links}>
            <Link to="/altro/importa/storico">{copy.importHistory.title}</Link>
            <Link to="/altro/importa/regole">{copy.importRules.title}</Link>
          </p>
        </>
      )}
    </Screen>
  )
}

/** Choices made in the review: a category per shop, the rows ticked. */
function useReviewState(review: Review) {
  const { mainCategories, subcategoriesOf, categoryById } = useData()
  const candidates = useMemo(() => review.rows.filter((r) => r.status === 'new' || r.status === 'off'), [review.rows])
  const groups = useMemo(() => groupByShop(candidates), [candidates])
  const [chosen, setChosen] = useState<Map<string, Suggestion | null>>(() => {
    const context = { mains: mainCategories, subcategoriesOf, categoryById }
    return new Map(
      groups.map((g) => [g.key, suggestCategory(g.rows[0], review.rules, context, review.existing)] as const),
    )
  })
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () => new Set(candidates.filter((r) => r.status === 'new').map((r) => r.ref)),
  )
  return { groups, chosen, setChosen, ticked, setTicked }
}

function ReviewStep({
  review,
  onDone,
}: {
  review: Review
  onDone: (n: number, completed: number, recurringDone: number) => void
}) {
  const user = useCurrentUser()
  const { categoryById, mainCategories, subcategoriesOf } = useData()
  const { showToast } = useToast()
  const { groups, chosen, setChosen, ticked, setTicked } = useReviewState(review)
  // A shop key, or ALL_LEFT for "Metti i restanti in…".
  const [picking, setPicking] = useState<string | null>(null)
  // Shops sent in bulk: their category is not learned as a rule.
  const [bulk, setBulk] = useState<ReadonlySet<string>>(new Set())
  const [writing, setWriting] = useState(false)
  // Amazon expenses already in the app that their order can complete.
  const completions = useMemo(
    () => amazonCompletions(review.rows, review.existing, { mains: mainCategories, subcategoriesOf, categoryById }),
    // Computed once per review: categories don't change while reviewing.
    [review],
  )
  const [completeOff, setCompleteOff] = useState<ReadonlySet<string>>(new Set())
  const [completeCategory, setCompleteCategory] = useState<Map<string, Suggestion | null>>(
    () => new Map(completions.map((c) => [c.expense.id, c.suggestion])),
  )
  const toComplete = completions.filter((c) => !completeOff.has(c.expense.id))
  // Recurring: bills to confirm, fixed amounts to correct (and the recurring expense too, unless unticked).
  const [recurringOff, setRecurringOff] = useState<ReadonlySet<string>>(new Set())
  const [keepRecurring, setKeepRecurring] = useState<ReadonlySet<string>>(new Set())
  const toApply = review.matches.filter((m) => !recurringOff.has(m.occurrence.id))
  // A recurring expense corrected in several months: its new amount comes from the latest debit.
  const latestCorrection = new Map<string, string>()
  for (const m of [...toApply].sort((a, b) => a.row.movement.date.localeCompare(b.row.movement.date))) {
    if (m.kind === 'correct' && m.recurring) latestCorrection.set(m.recurring.id, m.occurrence.id)
  }
  const [proposals, setProposals] = useState(review.proposals)
  const [creating, setCreating] = useState<RecurringProposal | null>(null)
  const changesCount = toComplete.length + toApply.length

  /** Category for a proposed recurring expense whose shop isn't in the rows to import (already in app). */
  function proposalCategory(key: string): Suggestion | undefined {
    const row = review.rows.find((r) => r.key === key)
    const context = { mains: mainCategories, subcategoriesOf, categoryById }
    return (row && suggestCategory(row, review.rules, context, review.existing)) ?? undefined
  }

  const selected = (g: ShopGroup) => g.rows.filter((r) => ticked.has(r.ref))
  const active = groups.filter((g) => selected(g).length > 0)
  const toChoose = active.filter((g) => !chosen.get(g.key))
  const ready = active.filter((g) => chosen.get(g.key))
  const excluded = groups.filter((g) => selected(g).length === 0)
  const inApp = review.rows.filter((r) => r.status === 'duplicate' || r.status === 'imported')
  const rows = active.flatMap(selected)
  const total = rows.reduce((sum, r) => sum + r.movement.amountCents, 0)

  function toggleGroup(g: ShopGroup, on: boolean) {
    setTicked((current) => {
      const next = new Set(current)
      for (const r of g.rows) {
        if (on) next.add(r.ref)
        else next.delete(r.ref)
      }
      return next
    })
  }

  async function run() {
    if (!navigator.onLine) {
      showToast(copy.bankImport.offline, 'error')
      return
    }
    setWriting(true)
    const expenses: ImportedExpense[] = []
    const rules: ImportRule[] = []
    for (const g of ready) {
      const choice = chosen.get(g.key)
      if (!choice) continue
      for (const r of selected(g)) {
        expenses.push({
          ref: r.ref,
          owner: r.owner,
          title: review.rules.get(g.key)?.title ?? r.title,
          // Amazon: what was bought, from the order history.
          note: r.amazon ? r.amazon.items.join(' | ').slice(0, 1000) : '',
          amountCents: r.movement.amountCents,
          date: r.movement.date,
          ...choice,
        })
      }
      const known = review.rules.get(g.key)
      if (bulk.has(g.key) || isAmazonOrderKey(g.key)) continue
      if (!known || known.categoryId !== choice.categoryId || known.subcategoryId !== choice.subcategoryId) {
        rules.push({ key: g.key, title: known?.title ?? g.title, ...choice })
      }
    }
    const changes: ImportChange[] = []
    for (const c of toComplete) {
      const category = completeCategory.get(c.expense.id) ?? null
      const after = {
        ...(c.title !== null ? { title: c.title.slice(0, 40) } : {}),
        ...(c.note !== null ? { note: c.note } : {}),
        ...(category ?? {}),
      }
      const before = Object.fromEntries(
        Object.keys(after).map((k) => [k, c.expense[k as 'title' | 'note' | 'categoryId' | 'subcategoryId']]),
      )
      changes.push({ kind: 'expense', id: c.expense.id, before, after })
    }
    for (const m of toApply) {
      const { occurrence: o, row } = m
      const amountCents = row.movement.amountCents
      if (m.kind === 'confirm') {
        changes.push({
          kind: 'expense',
          id: o.id,
          before: { status: o.status, amountCents: o.amountCents, date: o.date, importRef: null },
          after: { status: 'confirmed', amountCents, date: row.movement.date, importRef: row.ref },
        })
      } else {
        changes.push({
          kind: 'expense',
          id: o.id,
          before: { amountCents: o.amountCents, importRef: null },
          after: { amountCents, importRef: row.ref },
        })
        const latest = m.recurring && latestCorrection.get(m.recurring.id) === o.id
        if (m.recurring && latest && !keepRecurring.has(o.id) && m.recurring.amountCents !== amountCents) {
          changes.push({
            kind: 'recurring',
            id: m.recurring.id,
            before: { amountCents: m.recurring.amountCents },
            after: { amountCents },
          })
        }
      }
    }
    try {
      // Bills confirmed: the estimate of their recurring expense becomes the average of the last 3.
      const bills = new Map<string, { rec: Recurring; confirmed: ConfirmedBill[] }>()
      for (const m of toApply) {
        if (m.kind !== 'confirm' || !m.recurring || m.recurring.amountType !== 'variable') continue
        const entry = bills.get(m.recurring.id) ?? { rec: m.recurring, confirmed: [] }
        entry.confirmed.push({ id: m.occurrence.id, date: m.row.movement.date, amountCents: m.row.movement.amountCents })
        bills.set(m.recurring.id, entry)
      }
      for (const { rec, confirmed } of bills.values()) {
        const update = await refreshedEstimate(rec, confirmed)
        if (!update) continue
        changes.push({
          kind: 'recurring',
          id: rec.id,
          before: { amountCents: rec.amountCents },
          after: { amountCents: update.estimate },
        })
        for (const e of update.pending) {
          changes.push({
            kind: 'expense',
            id: e.id,
            before: { amountCents: e.amountCents },
            after: { amountCents: update.estimate },
          })
        }
      }
      await writeImport({ files: review.files, expenses, rules, changes }, user.uid)
      onDone(expenses.length, toComplete.length, toApply.length)
    } catch (error) {
      console.warn('Import failed', error)
      showToast(copy.bankImport.failed, 'error')
      setWriting(false)
    }
  }

  const groupProps = {
    ticked,
    categoryById,
    chosen,
    onPick: setPicking,
    onToggleGroup: toggleGroup,
    onToggleRow: (ref: string) =>
      setTicked((current) => {
        const next = new Set(current)
        if (next.has(ref)) next.delete(ref)
        else next.add(ref)
        return next
      }),
  }

  return (
    <>
      <section className={styles.card} aria-live="polite">
        <strong>
          {rows.length
            ? fill(copy.bankImport.summary, { n: rows.length, importo: formatCents(total) })
            : copy.bankImport.summaryNone}
        </strong>
        <span className={styles.muted}>
          {[
            inApp.length === 1 ? copy.bankImport.alreadyOne : fill(copy.bankImport.already, { n: inApp.length }),
            review.skipped ? fill(copy.bankImport.skipped, { n: review.skipped }) : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
        {review.cardNote && <p className={styles.note}>{review.cardNote}</p>}
      </section>

      {review.matches.length > 0 && (
        <GroupSection title={copy.bankImport.recurringTitle} hint={copy.bankImport.recurringHint}>
          {review.matches.map((m) => {
            const on = !recurringOff.has(m.occurrence.id)
            const amount = formatCents(m.row.movement.amountCents)
            const detail =
              m.kind === 'confirm'
                ? fill(copy.bankImport.recurringConfirm, {
                    stima: formatCents(m.occurrence.amountCents),
                    importo: amount,
                  })
                : fill(copy.bankImport.recurringCorrect, {
                    prima: formatCents(m.occurrence.amountCents),
                    importo: amount,
                  })
            return (
              <li key={m.occurrence.id} className={styles.shop}>
                <label className={styles.row}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setRecurringOff((current) => toggled(current, m.occurrence.id))}
                  />
                  <span className={styles.shopText}>
                    <strong>{m.occurrence.title || m.row.title}</strong>
                    <span className={styles.muted}>
                      {m.row.movement.date.slice(5).split('-').reverse().join('/')} · {detail}
                    </span>
                  </span>
                </label>
                {on &&
                  m.kind === 'correct' &&
                  m.recurring &&
                  latestCorrection.get(m.recurring.id) === m.occurrence.id && (
                    <label className={`${styles.row} ${styles.subOption}`}>
                      <input
                        type="checkbox"
                        checked={!keepRecurring.has(m.occurrence.id)}
                        onChange={() => setKeepRecurring((current) => toggled(current, m.occurrence.id))}
                      />
                      <span className={styles.muted}>{fill(copy.bankImport.recurringAlso, { importo: amount })}</span>
                    </label>
                  )}
              </li>
            )
          })}
        </GroupSection>
      )}

      {toChoose.length > 0 && (
        <GroupSection title={copy.bankImport.toChoose} hint={copy.bankImport.toChooseHint}>
          <Button variant="soft" className={styles.allLeft} onClick={() => setPicking(ALL_LEFT)}>
            {fill(copy.bankImport.allLeft, { n: toChoose.length })}
          </Button>
          {toChoose.map((g) => (
            <ShopCard key={g.key} group={g} {...groupProps} />
          ))}
        </GroupSection>
      )}
      {ready.length > 0 && (
        <GroupSection title={copy.bankImport.ready} hint={copy.bankImport.readyHint}>
          {ready.map((g) => (
            <ShopCard key={g.key} group={g} {...groupProps} />
          ))}
        </GroupSection>
      )}
      {excluded.length > 0 && (
        <GroupSection title={copy.bankImport.excluded} hint={copy.bankImport.excludedHint}>
          {excluded.map((g) => (
            <ShopCard key={g.key} group={g} {...groupProps} />
          ))}
        </GroupSection>
      )}
      {completions.length > 0 && (
        <GroupSection title={copy.bankImport.complete} hint={copy.bankImport.completeHint}>
          {completions.map((c) => {
            const on = !completeOff.has(c.expense.id)
            const target = completeCategory.get(c.expense.id)
            const main = categoryById.get(target?.categoryId ?? c.expense.categoryId)
            const sub = (target ? target.subcategoryId : c.expense.subcategoryId)
              ? categoryById.get((target ? target.subcategoryId : c.expense.subcategoryId) as string)
              : undefined
            return (
              <li key={c.expense.id} className={styles.shop}>
                <label className={styles.row}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setCompleteOff((current) => {
                        const next = new Set(current)
                        if (on) next.add(c.expense.id)
                        else next.delete(c.expense.id)
                        return next
                      })
                    }
                  />
                  <span className={styles.shopText}>
                    <strong>{c.title ?? c.expense.title}</strong>
                    <span className={styles.muted}>
                      {c.row.movement.date.slice(5).split('-').reverse().join('/')} ·{' '}
                      <span className="amount">{formatCents(c.expense.amountCents)}</span>
                      {c.title && ` · ${fill(copy.bankImport.wasTitled, { titolo: c.expense.title || '—' })}`}
                    </span>
                  </span>
                </label>
                {on && (
                  <button
                    type="button"
                    className={styles.category}
                    onClick={() => setPicking(`expense:${c.expense.id}`)}
                  >
                    {main && <CategoryIcon icon={sub?.icon ?? main.icon} color={main.color} size={28} />}
                    <span>
                      {main ? (sub ? `${main.name} › ${sub.name}` : main.name) : ''}
                      {!target && <span className={styles.muted}> · {copy.bankImport.keepCategory}</span>}
                    </span>
                  </button>
                )}
              </li>
            )
          })}
        </GroupSection>
      )}
      {inApp.length > 0 && (
        <details className={styles.card}>
          <summary className={styles.summaryToggle}>
            {copy.bankImport.inApp} ({inApp.length})
          </summary>
          <p className={styles.muted}>{copy.bankImport.inAppHint}</p>
          <ul className={styles.rows}>
            {inApp.map((r) => (
              <li key={r.ref} className={styles.row}>
                <span className={styles.rowDate}>{r.movement.date.slice(5).split('-').reverse().join('/')}</span>
                <span className={styles.rowText}>{r.title}</span>
                <span className="amount">{formatCents(r.movement.amountCents)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {proposals.length > 0 && (
        <GroupSection title={copy.bankImport.proposalsTitle} hint={copy.bankImport.proposalsHint}>
          {proposals.map((p) => (
            <li key={p.key} className={styles.shop}>
              <span className={styles.shopText}>
                <strong>{p.title}</strong>
                <span className={styles.muted}>
                  {fill(p.amountType === 'fixed' ? copy.bankImport.proposalFixed : copy.bankImport.proposalVariable, {
                    importo: formatCents(p.amountCents),
                    frequenza: copy.bankImport.proposalFrequency[p.frequency],
                    giorno: p.dayOfMonth,
                    n: p.count,
                  })}
                </span>
              </span>
              <div className={styles.proposalActions}>
                <Button variant="soft" onClick={() => setCreating(p)}>
                  {copy.bankImport.createRecurring}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    rememberNotRecurring(p.key)
                    setProposals((current) => current.filter((x) => x.key !== p.key))
                  }}
                >
                  {copy.bankImport.notRecurring}
                </Button>
              </div>
            </li>
          ))}
        </GroupSection>
      )}

      <div className={styles.footer}>
        {toChoose.length > 0 && (
          <p className={styles.muted}>
            {toChoose.length === 1 ? copy.bankImport.missingOne : fill(copy.bankImport.missing, { n: toChoose.length })}
          </p>
        )}
        <Button
          block
          onClick={() => void run()}
          disabled={writing || toChoose.length > 0 || rows.length + changesCount === 0}
          aria-busy={writing}
        >
          {writing
            ? copy.bankImport.importing
            : rows.length
              ? fill(copy.bankImport.importButton, { n: rows.length })
              : changesCount === toComplete.length
                ? fill(copy.bankImport.completeButton, { n: toComplete.length })
                : fill(copy.bankImport.applyButton, { n: changesCount })}
        </Button>
      </div>

      <AnimatePresence>
        {creating && (
          <RecurringEditSheet
            recurring={null}
            draft={{
              title: (review.rules.get(creating.key)?.title ?? creating.title).slice(0, 40),
              amountCents: creating.amountCents,
              amountType: creating.amountType,
              ...(chosen.get(creating.key) ?? proposalCategory(creating.key)),
              frequency: { type: creating.frequency, dayOfMonth: creating.dayOfMonth },
              startDate: creating.startDate,
            }}
            onSaved={() => setProposals((current) => current.filter((x) => x.key !== creating.key))}
            onClose={() => setCreating(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {picking && (
          <BulkEditSheet
            mode="category"
            allowNewSubcategory
            onClose={() => setPicking(null)}
            onApply={(change) => {
              if ('categoryId' in change && picking.startsWith('expense:')) {
                const id = picking.slice('expense:'.length)
                const choice = { categoryId: change.categoryId, subcategoryId: change.subcategoryId }
                setCompleteCategory((current) => new Map(current).set(id, choice))
              } else if ('categoryId' in change) {
                const choice = { categoryId: change.categoryId, subcategoryId: change.subcategoryId }
                const keys = picking === ALL_LEFT ? toChoose.map((g) => g.key) : [picking]
                setChosen((current) => {
                  const next = new Map(current)
                  for (const key of keys) next.set(key, choice)
                  return next
                })
                setBulk((current) => {
                  const next = new Set(current)
                  for (const key of keys) {
                    if (picking === ALL_LEFT) next.add(key)
                    else next.delete(key)
                  }
                  return next
                })
              }
              setPicking(null)
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}

function toggled(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  return next
}

function GroupSection({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <p className={styles.muted}>{hint}</p>
      <ul className={styles.groups}>{children}</ul>
    </section>
  )
}

interface ShopCardProps {
  group: ShopGroup
  ticked: ReadonlySet<string>
  chosen: Map<string, Suggestion | null>
  categoryById: ReadonlyMap<string, Category>
  onPick: (key: string) => void
  onToggleGroup: (g: ShopGroup, on: boolean) => void
  onToggleRow: (ref: string) => void
}

function ShopCard({ group, ticked, chosen, categoryById, onPick, onToggleGroup, onToggleRow }: ShopCardProps) {
  const { members } = useData()
  const [open, setOpen] = useState(false)
  const choice = chosen.get(group.key)
  const main = choice ? categoryById.get(choice.categoryId) : undefined
  const sub = choice?.subcategoryId ? categoryById.get(choice.subcategoryId) : undefined
  const n = group.rows.filter((r) => ticked.has(r.ref)).length
  const others = [...members.values()]
  return (
    <li className={styles.shop}>
      <div className={styles.shopHead}>
        <button type="button" className={styles.expand} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? <CaretDownIcon size={18} aria-hidden="true" /> : <CaretRightIcon size={18} aria-hidden="true" />}
          <span className={styles.shopText}>
            <strong>{group.title}</strong>
            <span className={styles.muted}>
              {n === group.rows.length
                ? group.rows.length === 1
                  ? copy.bankImport.countOne
                  : fill(copy.bankImport.count, { n: group.rows.length })
                : fill(copy.bankImport.selected, { n, tot: group.rows.length })}{' '}
              · <span className="amount">{formatCents(group.totalCents)}</span>
            </span>
          </span>
        </button>
        <button type="button" className={styles.toggle} onClick={() => onToggleGroup(group, n === 0)}>
          {n === 0 ? copy.bankImport.include : copy.bankImport.exclude}
        </button>
      </div>
      {n > 0 && (
        <button type="button" className={styles.category} onClick={() => onPick(group.key)}>
          {main ? (
            <>
              <CategoryIcon icon={sub?.icon ?? main.icon} color={main.color} size={28} />
              <span>{sub ? `${main.name} › ${sub.name}` : main.name}</span>
            </>
          ) : (
            <span className={styles.choose}>{copy.bankImport.chooseCategory}</span>
          )}
        </button>
      )}
      {open && (
        <ul className={styles.rows}>
          {group.rows.map((r) => {
            const kind = r.movement.kind
            const note =
              kind in copy.bankImport.kinds ? copy.bankImport.kinds[kind as keyof typeof copy.bankImport.kinds] : ''
            return (
              <li key={r.ref}>
                <label className={styles.row}>
                  <input type="checkbox" checked={ticked.has(r.ref)} onChange={() => onToggleRow(r.ref)} />
                  <span className={styles.rowDate}>{r.movement.date.slice(5).split('-').reverse().join('/')}</span>
                  <span className={styles.rowText}>
                    {copy.bankImport.sources[r.movement.source]}
                    {note && ` · ${note}`}
                  </span>
                  <Avatar member={members.get(r.owner)} size={20} others={others} />
                  <span className="amount">{formatCents(r.movement.amountCents)}</span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}
