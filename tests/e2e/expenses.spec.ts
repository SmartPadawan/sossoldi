import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'
import { STRANGER } from './houses.ts'

test('un estraneo resta fuori', async ({ phone }) => {
  const app = await phone(STRANGER, { signIn: false })
  await app.signIn(STRANGER)
  await expect(app.page.getByText('Questa casa non è la tua')).toBeVisible()
  await expect(app.page.getByRole('navigation')).toHaveCount(0)
})

test('prima apertura: la casa si prepara da sola, e il secondo telefono la trova pronta', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await expect.poll(async () => (await house.list('categories')).length).toBeGreaterThan(20)
  const before = await house.list('categories')
  await phone(house.marco)
  await expect
    .poll(async () => (await house.list('members')).map((m) => m.email).sort())
    .toEqual([house.anna, house.marco])
  expect(await house.list('categories')).toHaveLength(before.length)
  await anna.page.getByRole('link', { name: 'Altro' }).click()
  await anna.page.getByRole('link', { name: /Categorie e budget/ }).click()
  await expect(anna.page.getByText('Alimentari')).toBeVisible()
})

test('aggiungere, correggere ed eliminare una spesa, visti subito dall’altro telefono', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  const marco = await phone(house.marco)

  await anna.addExpense('Pizza', '18,50')
  await expect(anna.total()).toHaveText(/18,50/)
  await expect(marco.row('Pizza')).toContainText('18,50')
  await expect(marco.total()).toHaveText(/18,50/)
  expect(await house.expense('Pizza')).toMatchObject({
    amountCents: 1850,
    date: day(),
    categoryId: 'alimentari',
    status: 'confirmed',
  })

  await marco.row('Pizza').click()
  await marco.sheet.getByLabel('Importo').fill('20')
  await marco.save()
  await expect(anna.row('Pizza')).toContainText('20,00')

  await anna.row('Pizza').click()
  await anna.sheet.getByRole('button', { name: 'Elimina', exact: true }).click()
  await anna.page.getByRole('button', { name: 'Annulla', exact: true }).click()
  await expect(anna.row('Pizza')).toBeVisible()
  await anna.row('Pizza').click()
  await anna.sheet.getByRole('button', { name: 'Elimina', exact: true }).click()
  await expect(anna.row('Pizza')).toHaveCount(0)
  // The real deletion comes when "Annulla" is gone.
  await expect(marco.row('Pizza')).toHaveCount(0, { timeout: 15_000 })
  expect(await house.expense('Pizza')).toBeUndefined()
})

test('una casa non vede le spese dell’altra', async ({ house, guestHouse, phone }) => {
  await house.write('expenses', { a: expenseDoc({ title: 'Segreta', date: day() }) })
  const guest = await phone(guestHouse.guest)
  await guest.addExpense('Della casa accanto', '7')
  await guest.goto('/movimenti')
  await expect(guest.row('Della casa accanto')).toBeVisible()
  await expect(guest.row('Segreta')).toHaveCount(0)
  const anna = await phone(house.anna)
  await expect(anna.row('Segreta')).toBeVisible()
  await expect(anna.row('Della casa accanto')).toHaveCount(0)
})

test('lo scontrino si carica e si vede sull’altro telefono', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.openNewExpense()
  await anna.sheet.getByLabel('Importo').fill('33')
  await anna.sheet.getByLabel(/^Titolo/).fill('Con foto')
  await anna.sheet.getByRole('button', { name: 'Alimentari', exact: true }).click()
  await anna.sheet.getByLabel('Galleria').setInputFiles('public/icons/icon-512.png')
  await expect(anna.sheet.getByRole('button', { name: 'Apri lo scontrino a schermo intero' })).toBeVisible()
  await anna.save()
  await expect
    .poll(async () => (await house.expense('Con foto'))?.receipt, { timeout: 20_000 })
    .toMatchObject({ width: 512 })

  const marco = await phone(house.marco)
  await marco.row('Con foto').click()
  await marco.sheet.getByRole('button', { name: 'Apri lo scontrino a schermo intero' }).click()
  await expect(marco.page.getByRole('img', { name: 'Scontrino', exact: true })).toBeVisible()
})
