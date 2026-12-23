import {
  CarProfileIcon,
  CaretRightIcon,
  FlagCheckeredIcon,
  KeyIcon,
  LinkIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
} from '@phosphor-icons/react'
import { AnimatePresence } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useCurrentUser } from '../auth/auth-context'
import { photosEnabled } from '../firebase/config'
import { CarDocumentThumb } from '../cars/CarDocumentField'
import documentStyles from '../cars/CarDocuments.module.css'
import { CarDeadlinesSection } from '../cars/CarDeadlinesSection'
import { CarDeadlinesSheet } from '../cars/CarDeadlinesSheet'
import { CarEditSheet } from '../cars/CarEditSheet'
import styles from '../cars/CarScreens.module.css'
import { ConcludeCarDialog } from '../cars/ConcludeCarDialog'
import {
  consumptionUnit,
  consumptionValue,
  formatConsumption,
  formatConsumptionOther,
  formatQuantity,
  formatTimeLeft,
  formatUnitPrice,
} from '../cars/format'
import { ENERGY_UNIT } from '../cars/fuels'
import { LinkExpensesSheet } from '../cars/LinkExpensesSheet'
import { formatDecimal, formatKm, unitPrice } from '../cars/numbers'
import { expenseCarRelation } from '../cars/relation'
import { carStats, incompleteRefuels, type EnergyStats, type Refuel } from '../cars/stats'
import { useCarAlerts } from '../cars/useCarAlerts'
import { TrendChart, type TrendPoint } from '../cars/TrendChart'
import { CategoryIcon } from '../categories/CategoryIcon'
import { Button } from '../components/Button'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { RowsSkeleton } from '../components/Skeleton'
import { useToast } from '../components/toast-context'
import { copy, fill } from '../copy/it'
import { deleteCar, reopenCar } from '../data/cars'
import { useData } from '../data/data-context'
import { GENERALI_ID } from '../data/seed'
import { compareNewestFirst, isCounted } from '../data/selectors'
import { CAR_DOCUMENTS, type Car, type Expense } from '../data/types'
import { useExpensesWith } from '../data/useExpensesWith'
import { ExpenseRow } from '../expenses/ExpenseRow'
import { useUrlOverlay } from '../hooks/useUrlOverlay'
import { formatShortDate } from '../lib/dates'
import { formatCents } from '../lib/money'
import { rememberExpense } from '../sheet/recentlySeen'
import { useExpenseSheet } from '../sheet/useExpenseSheet'
import { SettingsPage } from './more/SettingsPage'

const NEW = 'nuova'
const REFUELS_SHOWN = 5
const EXPENSES_SHOWN = 10

function CarList({ cars }: { cars: Car[] }) {
  const alerts = useCarAlerts()
  return (
    <ul className={styles.plainList}>
      {cars.map((car) => {
        const alert = alerts.find((a) => a.car.id === car.id)
        return (
          <li key={car.id}>
            <Link to={`/altro/auto/${car.id}`} className={styles.carRow}>
              <CategoryIcon icon={car.icon} color={car.color} size={48} />
              <span className={styles.rowText}>
                <strong>{car.name}</strong>
                <span className={styles.muted}>
                  {[copy.cars.fuels[car.fuel], car.plate].filter(Boolean).join(' · ')}
                </span>
                {alert && (
                  <span className={alert.level === 'overdue' ? styles.warn : styles.soon}>
                    {copy.cars.deadline[alert.kind]}: {formatTimeLeft(alert)}
                  </span>
                )}
              </span>
              <CaretRightIcon size={20} aria-hidden="true" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** Altro › Auto: the cars in use, and below the ones no longer used. */
export function CarsScreen() {
  const { cars, carsLoaded } = useData()
  const navigate = useNavigate()
  const editor = useUrlOverlay('auto')
  const inUse = cars.filter((c) => c.endDate === null)
  const concluded = cars.filter((c) => c.endDate !== null)

  return (
    <SettingsPage title={copy.cars.title} intro={copy.cars.intro}>
      <Button className={styles.add} onClick={() => editor.open(NEW)}>
        <PlusIcon size={20} weight="bold" aria-hidden="true" />
        {copy.cars.add}
      </Button>

      {!carsLoaded ? (
        <RowsSkeleton rows={2} />
      ) : cars.length === 0 ? (
        <EmptyState
          icon={<CarProfileIcon size={48} weight="duotone" />}
          title={copy.cars.emptyTitle}
          line={copy.cars.emptyLine}
        />
      ) : (
        <CarList cars={inUse} />
      )}
      {concluded.length > 0 && (
        <section aria-labelledby="cars-concluded">
          <h2 id="cars-concluded" className={styles.sectionTitle}>
            {copy.cars.concluded}
          </h2>
          <CarList cars={concluded} />
        </section>
      )}

      <AnimatePresence>
        {editor.current === NEW && (
          <CarEditSheet
            car={null}
            onClose={editor.close}
            // In place of the sheet's history entry: "back" returns to the list.
            onCreated={(id) => void navigate(`/altro/auto/${id}`, { replace: true, state: { created: true } })}
          />
        )}
      </AnimatePresence>
    </SettingsPage>
  )
}

function ConsumptionBlock({ stats, single }: { stats: EnergyStats; single: boolean }) {
  const { energy, per100 } = stats
  const unit = copy.cars.quantity[ENERGY_UNIT[energy]].toLowerCase()
  return (
    <div className={styles.block}>
      <h3 className={styles.label}>
        {single
          ? copy.cars.consumption
          : fill(copy.cars.consumptionOf, { carburante: copy.cars.energies[energy].toLowerCase() })}
      </h3>
      {per100 === null ? (
        <p className={styles.muted}>
          {fill(copy.cars.consumptionNone, { unita: energy === 'electricity' ? 'kWh' : unit })}
        </p>
      ) : (
        <>
          <p className={`${styles.big} amount`}>{formatConsumption(per100, energy)}</p>
          <p className={styles.muted}>
            {formatConsumptionOther(per100, energy)}.{' '}
            {fill(copy.cars.consumptionOver, { km: formatKm(stats.measuredKm) })}
          </p>
        </>
      )}
      {stats.lastPrice !== null && stats.averagePrice !== null && (
        <p className={styles.muted}>
          {fill(copy.cars.pricePaid, {
            ultimo: formatUnitPrice(stats.lastPrice, energy),
            media: formatUnitPrice(stats.averagePrice, energy),
          })}
        </p>
      )}
    </div>
  )
}

function Trends({ stats, refuels, single }: { stats: EnergyStats; refuels: Refuel[]; single: boolean }) {
  const { energy } = stats
  const list = refuels.filter((r) => r.energy === energy)
  const suffix = single ? '' : ` · ${copy.cars.energies[energy]}`
  const consumption: TrendPoint[] = list.flatMap((r) =>
    r.per100 === null ? [] : [{ key: r.expense.id, date: r.expense.date, value: consumptionValue(r.per100, energy) }],
  )
  const prices: TrendPoint[] = list.flatMap((r) =>
    r.quantity === null
      ? []
      : [{ key: r.expense.id, date: r.expense.date, value: unitPrice(r.expense.amountCents, r.quantity) }],
  )
  const drawable = (points: TrendPoint[]) => points.length >= 3 && points[0].date !== points[points.length - 1].date
  if (!drawable(consumption) && !drawable(prices)) return null
  return (
    <section className={styles.card}>
      {drawable(consumption) && (
        <TrendChart
          title={copy.cars.trendConsumption + suffix}
          unit={consumptionUnit(energy)}
          points={consumption}
          format={(v) => `${formatDecimal(v, 1)} ${consumptionUnit(energy)}`}
          formatTick={(v) => formatDecimal(v, 1)}
        />
      )}
      {drawable(prices) && (
        <TrendChart
          title={copy.cars.trendPrice + suffix}
          unit={copy.cars.priceUnit[ENERGY_UNIT[energy]]}
          points={prices}
          format={(v) => formatUnitPrice(v, energy)}
          formatTick={(v) => formatDecimal(v, 3)}
        />
      )}
    </section>
  )
}

function RefuelRow({ refuel, single }: { refuel: Refuel; single: boolean }) {
  const { open } = useExpenseSheet()
  const { expense, energy, km, quantity, per100, full } = refuel
  const missing = km === null || quantity === null
  const details = [
    quantity !== null
      ? `${formatQuantity(quantity, energy)} a ${formatUnitPrice(unitPrice(expense.amountCents, quantity), energy)}`
      : null,
    km !== null ? `${formatKm(km)} ${copy.cars.kmUnit}` : null,
    !full && !missing ? copy.cars.refuelPartial : null,
    missing
      ? fill(copy.cars.refuelMissing, {
          unita: energy === 'electricity' ? 'kWh' : copy.cars.quantity[ENERGY_UNIT[energy]].toLowerCase(),
        })
      : null,
  ].filter(Boolean)
  return (
    <li>
      <button
        type="button"
        className={styles.refuel}
        onClick={() => {
          rememberExpense(expense)
          open(expense.id)
        }}
      >
        <span className={styles.rowText}>
          <strong>
            {formatShortDate(expense.date)}
            {!single && ` · ${copy.cars.energies[energy]}`}
          </strong>
          <span className={missing ? styles.warn : styles.muted}>{details.join(' · ')}</span>
        </span>
        <span className={styles.refuelSide}>
          <span className="amount">{formatCents(expense.amountCents)}</span>
          {per100 !== null && <strong>{formatConsumption(per100, energy)}</strong>}
        </span>
      </button>
    </li>
  )
}

/** Altro › Auto › one car: consumption, distance, costs, refuels, documents. */
export function CarDetailScreen() {
  const { id = '' } = useParams()
  const user = useCurrentUser()
  const { today, cars, carsLoaded, categoryById } = useData()
  const { loaded, failed, expenses } = useExpensesWith('carId')
  const navigate = useNavigate()
  // Just added: the listener hands it out a moment later.
  const created = (useLocation().state as { created?: boolean } | null)?.created === true
  const { showToast } = useToast()
  const overlay = useUrlOverlay('scheda')
  const [dialog, setDialog] = useState<'conclude' | 'delete' | null>(null)
  const [allRefuels, setAllRefuels] = useState(false)
  const [shown, setShown] = useState(EXPENSES_SHOWN)
  const car = cars.find((c) => c.id === id)

  const mine = useMemo(
    () => expenses.filter((e) => e.carId === id && isCounted(e)).sort(compareNewestFirst),
    [expenses, id],
  )
  const stats = useMemo(
    () => (car ? carStats(car, mine, (e: Expense) => expenseCarRelation(e, categoryById) === 'fuel', today) : null),
    [car, mine, categoryById, today],
  )

  const back = { to: '/altro/auto', label: copy.cars.title }
  // Deleted (here or on the other phone): back to the list.
  if (carsLoaded && !car && !created) return <Navigate to="/altro/auto" replace />
  if (!car || !stats) return <RowsSkeleton rows={4} />

  // A second energy (petrol on an LPG car) only shows once used.
  const energies = stats.energies.filter((e, i) => i === 0 || e.refuels > 0)
  const single = energies.length === 1
  const refuels = [...stats.refuels].reverse()
  const incomplete = incompleteRefuels(stats).length
  // Refuels have their own list.
  const refuelIds = new Set(stats.refuels.map((r) => r.expense.id))
  const others = mine.filter((e) => !refuelIds.has(e.id))
  const rejected = (error: unknown) => {
    console.warn('Car write rejected', error)
    showToast(copy.expense.rejected, 'error')
  }

  return (
    <SettingsPage
      title={car.name}
      intro={[copy.cars.fuels[car.fuel], car.plate].filter(Boolean).join(' · ')}
      back={back}
    >
      {car.endDate && (
        <p className={styles.note}>{fill(copy.cars.concludedNote, { data: formatShortDate(car.endDate) })}</p>
      )}
      {failed && (
        <p className={styles.note} role="alert">
          {copy.cars.loadFailed}
        </p>
      )}

      {!loaded && !failed ? (
        <RowsSkeleton rows={4} />
      ) : (
        <>
          <section className={styles.card}>
            <div className={styles.cardHead}>
              <CategoryIcon icon={car.icon} color={car.color} size={56} />
              <div className={styles.block}>
                <h2 className={styles.label}>{copy.cars.distance}</h2>
                <p className={`${styles.big} amount`}>
                  {formatKm(stats.currentKm)} {copy.cars.kmUnit}
                </p>
              </div>
            </div>
            {stats.drivenKm > 0 && (
              <p className={styles.muted}>
                {fill(copy.cars.drivenSince, { km: formatKm(stats.drivenKm), data: formatShortDate(car.startDate) })}
                {stats.kmPerMonth !== null &&
                  `. ${fill(copy.cars.kmPerMonth, { km: formatKm(Math.round(stats.kmPerMonth)) })}`}
              </p>
            )}
            {energies.map((e) => (
              <ConsumptionBlock key={e.energy} stats={e} single={single} />
            ))}
          </section>

          {car.endDate === null && (
            <CarDeadlinesSection car={car} expenses={mine} stats={stats} onEdit={() => overlay.open('scadenze')} />
          )}

          {energies.map((e) => (
            <Trends key={e.energy} stats={e} refuels={stats.refuels} single={single} />
          ))}

          {mine.length > 0 && (
            <section className={styles.card} aria-labelledby="car-costs">
              <h2 id="car-costs" className={styles.label}>
                {copy.cars.costs}
              </h2>
              <p className={`${styles.big} amount`}>{formatCents(stats.totalCents)}</p>
              <p className={styles.muted}>
                {fill(copy.cars.costsThisYear, { anno: today.slice(0, 4), importo: formatCents(stats.thisYearCents) })}
                {stats.centsPerKm !== null &&
                  ` · ${fill(copy.cars.costPerKm, { importo: formatCents(Math.round(stats.centsPerKm)) })}`}
              </p>
              <ul className={styles.breakdown}>
                {stats.bySubcategory.map(({ categoryId, subcategoryId, cents }) => {
                  const main = categoryById.get(categoryId) ?? categoryById.get(GENERALI_ID)
                  const sub = subcategoryId ? categoryById.get(subcategoryId) : undefined
                  return (
                    <li key={`${categoryId}|${subcategoryId}`}>
                      <CategoryIcon icon={sub?.icon ?? main?.icon} color={main?.color} size={28} />
                      <span className={styles.rowText}>{sub?.name ?? main?.name}</span>
                      <span className="amount">{formatCents(cents)}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {refuels.length > 0 && (
            <section aria-labelledby="car-refuels">
              <h2 id="car-refuels" className={styles.sectionTitle}>
                {copy.cars.refuels}
              </h2>
              {incomplete > 0 && (
                <p className={styles.muted}>
                  {incomplete === 1 ? copy.cars.incompleteOne : fill(copy.cars.incompleteMany, { n: incomplete })}
                </p>
              )}
              <ul className={styles.plainList}>
                {(allRefuels ? refuels : refuels.slice(0, REFUELS_SHOWN)).map((r) => (
                  <RefuelRow key={r.expense.id} refuel={r} single={single} />
                ))}
              </ul>
              {!allRefuels && refuels.length > REFUELS_SHOWN && (
                <button type="button" className={styles.textButton} onClick={() => setAllRefuels(true)}>
                  {fill(copy.cars.refuelsAll, { n: refuels.length })}
                </button>
              )}
            </section>
          )}

          {(others.length > 0 || mine.length === 0) && (
            <section aria-labelledby="car-expenses">
              <h2 id="car-expenses" className={styles.sectionTitle}>
                {copy.cars.expenses}
              </h2>
              {mine.length === 0 ? (
                <p className={styles.muted}>{copy.cars.noExpenses}</p>
              ) : (
                <ul className={styles.plainList}>
                  {others.slice(0, shown).map((expense) => (
                    <li key={expense.id}>
                      <ExpenseRow expense={expense} />
                    </li>
                  ))}
                </ul>
              )}
              {others.length > shown && (
                <button type="button" className={styles.textButton} onClick={() => setShown((n) => n + 30)}>
                  {copy.cars.showMore}
                </button>
              )}
            </section>
          )}
        </>
      )}

      {photosEnabled && (
        <section aria-labelledby="car-documents" className={documentStyles.section}>
          <h2 id="car-documents" className={styles.sectionTitle}>
            {copy.cars.documents}
          </h2>
          <ul className={documentStyles.thumbs}>
            {CAR_DOCUMENTS.map((slot) => (
              <CarDocumentThumb key={slot} car={car} slot={slot} />
            ))}
          </ul>
        </section>
      )}

      <div className={styles.tools}>
        <Button variant="soft" onClick={() => overlay.open('modifica')}>
          <PencilSimpleIcon size={20} aria-hidden="true" />
          {copy.cars.edit}
        </Button>
        {car.endDate === null ? (
          <>
            <Button variant="soft" onClick={() => overlay.open('collega')}>
              <LinkIcon size={20} aria-hidden="true" />
              {copy.cars.link}
            </Button>
            <Button variant="soft" onClick={() => setDialog('conclude')}>
              <FlagCheckeredIcon size={20} aria-hidden="true" />
              {copy.cars.conclude}
            </Button>
          </>
        ) : (
          <Button
            variant="soft"
            onClick={() => {
              reopenCar(car.id, user.uid).catch(rejected)
              showToast(fill(copy.cars.reopened, { auto: car.name }), 'success')
            }}
          >
            <KeyIcon size={20} aria-hidden="true" />
            {copy.cars.reopen}
          </Button>
        )}
        <Button variant="ghost" className={styles.delete} onClick={() => setDialog('delete')}>
          <TrashIcon size={20} aria-hidden="true" />
          {copy.cars.delete}
        </Button>
      </div>

      <AnimatePresence>
        {overlay.current === 'modifica' && <CarEditSheet car={car} onClose={overlay.close} />}
        {overlay.current === 'scadenze' && <CarDeadlinesSheet car={car} onClose={overlay.close} />}
        {overlay.current === 'collega' && <LinkExpensesSheet car={car} onClose={overlay.close} />}
        {dialog === 'conclude' && (
          <ConcludeCarDialog car={car} currentKm={stats.currentKm} onClose={() => setDialog(null)} />
        )}
        {dialog === 'delete' && (
          <ConfirmDialog
            title={fill(copy.cars.deleteTitle, { auto: car.name })}
            message={copy.cars.deleteMessage}
            confirmLabel={copy.cars.delete}
            cancelLabel={copy.expense.cancel}
            onCancel={() => setDialog(null)}
            onConfirm={() => {
              setDialog(null)
              deleteCar(car, user.uid)
                .then(() => {
                  showToast(copy.cars.deleted, 'info')
                  void navigate('/altro/auto', { replace: true })
                })
                .catch((error: unknown) => {
                  console.warn('Car delete failed', error)
                  showToast(copy.cars.deleteFailed, 'error')
                })
            }}
          />
        )}
      </AnimatePresence>
    </SettingsPage>
  )
}
