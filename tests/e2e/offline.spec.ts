import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'

test('una spesa salvata senza rete arriva dopo, anche se nel frattempo l’app è stata chiusa', async ({
  house,
  phone,
}) => {
  const anna = await phone(house.anna)
  await anna.offline(true)
  await expect(anna.page.getByText('Offline, salvo tutto e sincronizzo dopo')).toBeVisible()
  await anna.addExpense('In montagna', '11')
  await expect(anna.row('In montagna')).toBeVisible()
  await anna.close()
  expect(await house.expense('In montagna')).toBeUndefined()

  await anna.offline(false)
  await anna.reopen()
  await expect.poll(async () => (await house.expense('In montagna'))?.amountCents).toBe(1100)
  await expect(anna.page.getByText('non è stata salvata')).toHaveCount(0)
})

test('l’app installata si apre senza rete', async ({ house, phone }) => {
  await house.write('expenses', { a: expenseDoc({ title: 'Già qui', date: day() }) })
  const anna = await phone(house.anna, { serviceWorker: true })
  await expect(anna.row('Già qui')).toBeVisible()
  await anna.page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await anna.close()
  await anna.offline(true)
  await anna.reopen()
  await expect(anna.row('Già qui')).toBeVisible()
  // Screens loaded on demand are on the phone too.
  await anna.page.getByRole('link', { name: 'Analisi' }).click()
  await expect(anna.page.getByText('Speso nel periodo')).toBeVisible()
})

test('una spesa rifiutata dal server si ritrova in Home e si può salvare di nuovo', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.offline(true)
  await anna.addExpense('Rifiutata', '42,50')
  await anna.close()
  await house.refuseExpenses(true)
  await anna.offline(false)
  await anna.reopen()

  const card = anna.page.getByRole('alert').filter({ hasText: 'Una spesa non è stata salvata' })
  await expect(card).toContainText('42,50', { timeout: 20_000 })
  await expect(anna.total()).toHaveText(/^0,00/)
  await card.getByRole('button', { name: 'Riprova' }).click()
  await expect(anna.page.getByText('il server la rifiuta ancora')).toBeVisible()
  await expect(card).toBeVisible()
  await house.refuseExpenses(false)
  await card.getByRole('button', { name: 'Riprova' }).click()
  await expect(card).toHaveCount(0)
  await expect.poll(async () => (await house.expense('Rifiutata'))?.amountCents).toBe(4250)
})

test('le spese di anni fa: ricerca, modifiche dell’altro telefono, eliminazioni, senza rete', async ({
  house,
  phone,
}) => {
  const old = Object.fromEntries(
    Array.from({ length: 700 }, (_, i) => [
      `x${i}`,
      expenseDoc({ title: i === 690 ? 'Violino' : 'Solita spesa', date: day(-i * 2) }),
    ]),
  )
  await house.write('expenses', old)
  const anna = await phone(house.anna)
  await anna.goto('/movimenti')
  const search = anna.page.getByRole('searchbox')
  await search.fill('violino')
  await expect(anna.row('Violino')).toBeVisible({ timeout: 20_000 })
  // Everything is on the phone: the list says it ends here.
  await expect(anna.page.getByText('Fine della lista')).toBeVisible()

  await house.remove('expenses', 'x690')
  await house.write('expenses', { x650: { ...old.x650, title: 'Violoncello', updatedAt: new Date() } })
  await anna.close()
  await anna.reopen('/movimenti')
  await anna.page.getByRole('searchbox').fill('viol')
  await expect(anna.row('Violoncello')).toBeVisible()
  await expect(anna.row('Violino')).toHaveCount(0)

  await anna.offline(true)
  await anna.page.getByRole('searchbox').fill('')
  await anna.page.getByRole('searchbox').fill('violonc')
  await expect(anna.row('Violoncello')).toBeVisible()
})
