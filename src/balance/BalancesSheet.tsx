import { PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useId, useState } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { deleteBalances, saveBalances } from '../data/balances'
import type { YearEndBalances } from '../data/types'
import { centsToInput, formatCents, parseBalanceToCents } from '../lib/money'
import formStyles from '../sheet/ExpenseForm.module.css'
import { MAX_ACCOUNTS, MAX_BALANCE_CENTS, type AccountBalance } from './bilancio'
import styles from './BalancesSheet.module.css'

interface Row {
  key: number
  name: string
  /** What was typed, without a sign: the sign is `negative` (the ± button). */
  amount: string
  negative: boolean
  investment: boolean
}

const MINUS = /[-−]/
const MINUSES = /[-−]/g

let rowKeys = 0
function newRow(name = '', cents: number | null = null, investment = false): Row {
  rowKeys += 1
  return {
    key: rowKeys,
    name,
    amount: cents === null ? '' : centsToInput(Math.abs(cents)),
    negative: (cents ?? 0) < 0,
    investment,
  }
}

interface BalancesSheetProps {
  year: number
  /** Editing these; null to write them for the first time. */
  existing: YearEndBalances | null
  /** Creating: the accounts of the latest year before (their amounts are not copied). */
  previousAccounts: AccountBalance[]
  onClose: () => void
}

/** The money on each account at 31 December of `year`; only the total counts. */
export function BalancesSheet({ year, existing, previousAccounts, onClose }: BalancesSheetProps) {
  const user = useCurrentUser()
  const { showToast } = useToast()
  const formId = useId()
  const [rows, setRows] = useState<Row[]>(() => {
    if (existing) return existing.accounts.map((a) => newRow(a.name, a.amountCents, a.investment ?? false))
    if (previousAccounts.length > 0) return previousAccounts.map((a) => newRow(a.name, null, a.investment ?? false))
    return [newRow()]
  })
  const [confirmDelete, setConfirmDelete] = useState(false)

  const parsed = rows.map((row) => ({
    row,
    blank: row.name.trim() === '' && row.amount.trim() === '',
    cents:
      row.amount.trim() === ''
        ? null
        : parseBalanceToCents(`${row.negative ? '-' : ''}${row.amount.trim()}`, MAX_BALANCE_CENTS),
  }))
  const filled = parsed.filter((p) => !p.blank)
  const complete = filled.every((p) => p.row.name.trim() !== '' && p.cents !== null)
  const canSave = filled.length > 0 && complete
  const total = parsed.reduce((sum, p) => sum + (p.cents ?? 0), 0)

  function update(key: number, patch: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  /**
   * The sign stays out of the text: with the caret before a typed "-" (the
   * field is right-aligned) "120-" would come out. A minus typed anyway
   * makes the balance negative; the ± button turns it back.
   */
  function changeAmount(row: Row, text: string) {
    update(row.key, MINUS.test(text) ? { amount: text.replace(MINUSES, ''), negative: true } : { amount: text })
  }

  function rejected(error: unknown) {
    console.warn('Balances write rejected', error)
    showToast(copy.expense.rejected, 'error')
  }

  function save() {
    if (!canSave) return
    const accounts: AccountBalance[] = filled.map((p) => ({
      name: p.row.name.trim(),
      amountCents: p.cents ?? 0,
      investment: p.row.investment,
    }))
    saveBalances(year, accounts, existing ?? undefined, user.uid).catch(rejected)
    navigator.vibrate?.(30)
    showToast(fill(copy.bilancio.savedToast, { anno: year }), 'success')
    onClose()
  }

  function remove() {
    if (!existing) return
    const accounts = existing.accounts
    deleteBalances(year).catch(rejected)
    setConfirmDelete(false)
    showToast(fill(copy.bilancio.deletedToast, { anno: year }), 'info', {
      label: copy.expense.undo,
      onAction: () => void saveBalances(year, accounts, undefined, user.uid).catch(rejected),
    })
    onClose()
  }

  return (
    <Sheet
      title={fill(copy.bilancio.sheetTitle, { anno: year })}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button type="submit" form={formId} block disabled={!canSave}>
          {copy.bilancio.save}
        </Button>
      }
    >
      <form
        id={formId}
        className={formStyles.form}
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <p className={formStyles.hint}>{copy.bilancio.sheetHint}</p>

        <ul className={styles.rows}>
          {parsed.map(({ row, cents }, index) => {
            const label = row.name.trim() || copy.bilancio.thisAccount
            const invalid = row.amount.trim() !== '' && cents === null
            return (
              <li key={row.key} className={styles.row}>
                <input
                  className={`${formStyles.input} ${styles.name}`}
                  maxLength={40}
                  autoComplete="off"
                  placeholder={copy.bilancio.accountPlaceholder}
                  aria-label={fill(copy.bilancio.accountName, { n: index + 1 })}
                  value={row.name}
                  onChange={(event) => update(row.key, { name: event.target.value })}
                />
                <Chip
                  className={styles.kind}
                  selected={row.investment}
                  aria-label={fill(copy.bilancio.investmentFor, { nome: label })}
                  onClick={() => update(row.key, { investment: !row.investment })}
                >
                  {copy.bilancio.investment}
                </Chip>
                <div className={styles.amountLine}>
                  <button
                    type="button"
                    className={styles.sign}
                    aria-pressed={row.negative}
                    aria-label={fill(copy.bilancio.sign, { nome: label })}
                    onClick={() => update(row.key, { negative: !row.negative })}
                  >
                    {row.negative ? '−' : '±'}
                  </button>
                  <input
                    className={`${formStyles.input} ${styles.amount} ${row.negative ? styles.negative : ''} amount`}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0,00"
                    aria-label={fill(copy.bilancio.amount, { nome: label })}
                    aria-invalid={invalid}
                    value={row.amount}
                    onChange={(event) => changeAmount(row, event.target.value)}
                  />
                  <span className={`${styles.currency} amount`} aria-hidden="true">
                    €
                  </span>
                  {rows.length > 1 && (
                    <button
                      type="button"
                      className={styles.remove}
                      aria-label={fill(copy.bilancio.remove, { nome: label })}
                      onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                    >
                      <TrashIcon size={20} aria-hidden="true" />
                    </button>
                  )}
                </div>
                {invalid && <p className={formStyles.error}>{copy.bilancio.amountInvalid}</p>}
              </li>
            )
          })}
        </ul>

        {rows.length < MAX_ACCOUNTS && (
          <Button variant="soft" className={styles.add} onClick={() => setRows((current) => [...current, newRow()])}>
            <PlusIcon size={20} aria-hidden="true" />
            {copy.bilancio.add}
          </Button>
        )}

        <p className={styles.total} aria-live="polite">
          <span>{copy.bilancio.total}</span>
          <strong className="amount">{formatCents(total)}</strong>
        </p>

        {existing && (
          <div className={formStyles.editFooter}>
            <Button variant="ghost" className={formStyles.delete} onClick={() => setConfirmDelete(true)}>
              <TrashIcon size={20} aria-hidden="true" />
              {fill(copy.bilancio.delete, { anno: year })}
            </Button>
          </div>
        )}

        <AnimatePresence>
          {confirmDelete && (
            <ConfirmDialog
              title={fill(copy.bilancio.deleteTitle, { anno: year })}
              message={fill(copy.bilancio.deleteMessage, { anno: year, dopo: year + 1 })}
              confirmLabel={copy.expense.delete}
              cancelLabel={copy.expense.cancel}
              onConfirm={remove}
              onCancel={() => setConfirmDelete(false)}
            />
          )}
        </AnimatePresence>
      </form>
    </Sheet>
  )
}
