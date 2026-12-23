import { useId, useState, type ReactNode } from 'react'
import { useCurrentUser } from '../auth/auth-context'
import { Button } from '../components/Button'
import { Chip } from '../components/Chip'
import { Sheet } from '../components/Sheet'
import { useToast } from '../components/toast-context'
import { copy } from '../copy/it'
import { setCarDeadlines } from '../data/cars'
import { useData } from '../data/data-context'
import type { Car } from '../data/types'
import formStyles from '../sheet/ExpenseForm.module.css'
import { DateChoice } from './DateChoice'
import { inspectionFrom } from './deadlines'
import styles from './Deadlines.module.css'
import { formatKm, parseKm } from './numbers'

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <fieldset className={formStyles.fieldset}>
      <legend className={formStyles.label}>{title}</legend>
      {children}
      <p className={styles.muted}>{hint}</p>
    </fieldset>
  )
}

function NumberField(props: { label: string; value: string; error: string | null; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <label htmlFor={id} className={formStyles.field}>
      <span className={styles.muted}>{props.label}</span>
      <input
        id={id}
        className={formStyles.input}
        inputMode="numeric"
        autoComplete="off"
        value={props.value}
        aria-invalid={props.error !== null}
        onChange={(event) => props.onChange(event.target.value)}
      />
      {props.error && <span className={formStyles.error}>{props.error}</span>}
    </label>
  )
}

/** Next due dates of a car, and the intervals they move by. Everything is optional. */
export function CarDeadlinesSheet({ car, onClose }: { car: Car; onClose: () => void }) {
  const user = useCurrentUser()
  const { today } = useData()
  const { showToast } = useToast()
  const ids = { form: useId(), insurer: useId() }
  const [d, setD] = useState(car.deadlines)
  const kmText = (km: number | null) => (km === null ? '' : formatKm(km))
  const [serviceKm, setServiceKm] = useState(kmText(d.serviceKm))
  const [everyKm, setEveryKm] = useState(kmText(d.serviceEveryKm))
  const [everyMonths, setEveryMonths] = useState(d.serviceEveryMonths === null ? '' : String(d.serviceEveryMonths))
  const set = (change: Partial<typeof d>) => setD((current) => ({ ...current, ...change }))

  const badKm = (text: string) => text.trim() !== '' && parseKm(text) === null
  const months = /^\d{1,2}$/.test(everyMonths.trim()) ? Number(everyMonths) : null
  const badMonths = everyMonths.trim() !== '' && (months === null || months < 1 || months > 60)
  const canSave = !badKm(serviceKm) && !badKm(everyKm) && !badMonths

  function setRegistered(registeredOn: string | null) {
    // Proposes the inspection only while there is none.
    const inspection = d.inspection ?? (registeredOn ? inspectionFrom(registeredOn, today) : null)
    set({ registeredOn, inspection })
  }

  function save() {
    if (!canSave) return
    setCarDeadlines(
      car.id,
      {
        ...d,
        insurer: d.insurer.trim(),
        serviceKm: parseKm(serviceKm),
        serviceEveryKm: parseKm(everyKm),
        serviceEveryMonths: months,
      },
      user.uid,
    ).catch((error: unknown) => {
      console.warn('Car write rejected', error)
      showToast(copy.expense.rejected, 'error')
    })
    showToast(copy.cars.deadlinesSaved, 'success')
    onClose()
  }

  const c = copy.cars
  return (
    <Sheet
      title={c.deadlines}
      closeLabel={copy.expense.close}
      onClose={onClose}
      footer={
        <Button type="submit" form={ids.form} block disabled={!canSave}>
          {c.save}
        </Button>
      }
    >
      <form
        id={ids.form}
        className={formStyles.form}
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <p className={styles.muted}>{c.deadlineIntro}</p>

        <Section title={c.deadline.tax} hint={c.taxHint}>
          <DateChoice label={c.deadline.tax} value={d.tax} onChange={(tax) => set({ tax })} />
        </Section>

        <Section title={c.deadline.insurance} hint={c.insuranceHint}>
          <DateChoice label={c.deadline.insurance} value={d.insurance} onChange={(insurance) => set({ insurance })} />
          <div className={formStyles.chips} role="group" aria-label={c.insuranceEvery}>
            {([12, 6] as const).map((n) => (
              <Chip key={n} selected={d.insuranceMonths === n} onClick={() => set({ insuranceMonths: n })}>
                {c.insuranceMonths[n]}
              </Chip>
            ))}
          </div>
          <label htmlFor={ids.insurer} className={formStyles.field}>
            <span className={styles.muted}>{c.insurer}</span>
            <input
              id={ids.insurer}
              className={formStyles.input}
              maxLength={40}
              autoComplete="off"
              placeholder={c.insurerPlaceholder}
              value={d.insurer}
              onChange={(event) => set({ insurer: event.target.value })}
            />
          </label>
        </Section>

        <Section title={c.registeredOn} hint={c.registeredHint}>
          <DateChoice label={c.registeredOn} value={d.registeredOn} onChange={setRegistered} />
        </Section>

        <Section title={c.deadline.inspection} hint={c.inspectionHint}>
          <DateChoice
            label={c.deadline.inspection}
            value={d.inspection}
            onChange={(inspection) => set({ inspection })}
          />
        </Section>

        <Section title={c.deadline.service} hint={c.serviceHint}>
          <DateChoice label={c.deadline.service} value={d.service} onChange={(service) => set({ service })} />
          <NumberField
            label={c.serviceKm}
            value={serviceKm}
            error={badKm(serviceKm) ? c.kmInvalid : null}
            onChange={setServiceKm}
          />
          <div className={styles.pair}>
            <NumberField
              label={c.serviceEveryMonths}
              value={everyMonths}
              error={badMonths ? c.monthsInvalid : null}
              onChange={setEveryMonths}
            />
            <NumberField
              label={c.serviceEveryKm}
              value={everyKm}
              error={badKm(everyKm) ? c.kmInvalid : null}
              onChange={setEveryKm}
            />
          </div>
        </Section>
      </form>
    </Sheet>
  )
}
