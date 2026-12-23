import { useCallback, useMemo } from 'react'
import { copy } from '../copy/it'
import { useData, useLiveExpenses } from '../data/data-context'
import type { Car, CarDeadline, Expense } from '../data/types'
import { setNewExpenseDraft } from '../sheet/newExpenseDraft'
import { NEW_EXPENSE, useOpenExpense } from '../sheet/useExpenseSheet'
import { carAlerts, deadlineCategory, type CarAlert } from './deadlines'
import { carStats } from './stats'

/** Only the expenses already at hand (the last two months): Home must not read a car's whole history. */
export function useCarAlerts(): CarAlert[] {
  const { cars, today } = useData()
  const { liveExpenses } = useLiveExpenses()
  return useMemo(
    () =>
      carAlerts(cars, today, (car) => {
        const recent = liveExpenses.filter((e) => e.carId === car.id)
        if (!recent.some((e) => e.odometerKm !== null)) return null
        const { currentKm, kmPerMonth } = carStats(car, recent, () => false, today)
        return { km: currentKm, perMonth: kmPerMonth }
      }),
    [cars, liveExpenses, today],
  )
}

/** "Segna pagato": a new expense for that deadline, with the category of the last time if known. */
export function useMarkPaid() {
  const { categories } = useData()
  const open = useOpenExpense()
  return useCallback(
    (car: Car, kind: CarDeadline, last: Expense | null = null) => {
      const category = last ?? deadlineCategory(kind, categories)
      setNewExpenseDraft({
        title: `${copy.cars.deadline[kind]} ${car.name}`.slice(0, 40),
        categoryId: category?.categoryId,
        subcategoryId: category?.subcategoryId ?? null,
        carId: car.id,
        carDeadline: kind,
      })
      open(NEW_EXPENSE)
    },
    [categories, open],
  )
}
