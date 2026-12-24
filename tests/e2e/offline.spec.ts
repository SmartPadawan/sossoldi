import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'
import { hosting } from './hosting.ts'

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

test('l’app installata si apre senza rete', async ({ house, phone, browserName }) => {
  await house.write('expenses', { a: expenseDoc({ title: 'Già qui', date: day() }) })
  const site = await hosting()
  try {
    const anna = await phone(house.anna, { serviceWorker: true, site: site.url })
    await expect(anna.row('Già qui')).toBeVisible()
    await anna.page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await anna.close()
    // The site is really gone. Playwright's "offline" on Safari's engine also stops what the
    // service worker answers by itself, which a phone without network doesn't do.
    site.close()
    if (browserName !== 'webkit') await anna.offline(true)
    await anna.reopen()
    await expect(anna.row('Già qui')).toBeVisible()
    // Screens loaded on demand are on the phone too.
    await anna.page.getByRole('link', { name: 'Analisi' }).click()
    await expect(anna.page.getByText('Speso nel periodo')).toBeVisible()
  } finally {
    site.close()
  }
})

test('una spesa rifiutata dal server si ritrova in Home e si può salvare di nuovo', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.offline(true)
  await anna.addExpense('Rifiutata', '42,50')
  await anna.close()
  await house.refuseWrites(true)
  await anna.offline(false)
  await anna.reopen()

  const card = anna.page.getByRole('alert').filter({ hasText: 'Una spesa non è stata salvata' })
  await expect(card).toContainText('42,50', { timeout: 20_000 })
  await expect(anna.total()).toHaveText(/^0,00/)
  await card.getByRole('button', { name: 'Riprova' }).click()
  await expect(anna.page.getByText('il server la rifiuta ancora')).toBeVisible()
  await expect(card).toBeVisible()
  await house.refuseWrites(false)
  await card.getByRole('button', { name: 'Riprova' }).click()
  await expect(card).toHaveCount(0)
  await expect.poll(async () => (await house.expense('Rifiutata'))?.amountCents).toBe(4250)
})

test('anche le altre modifiche rifiutate si ritrovano in Home, con il nome di quello che va rifatto', async ({
  house,
  phone,
}) => {
  const old = expenseDoc({ title: 'Vecchia', date: day(-300) })
  await house.write('expenses', { a: old, b: { ...old, title: 'Vecchissima' } })
  const anna = await phone(house.anna)
  // The history is on the phone, and shows the change before the server says no.
  await anna.goto('/movimenti')
  await expect(anna.row('Vecchissima')).toBeVisible()
  // The screens used below, already open once: without a service worker they need the network.
  const more = anna.page.getByRole('main').getByRole('link', { name: 'Altro' })
  await anna.page.getByRole('link', { name: 'Altro' }).click()
  for (const screen of [/^Eventi/, /^Categorie e budget/]) {
    await anna.page.getByRole('link', { name: screen }).click()
    await more.click()
  }

  await anna.offline(true)
  await anna.page.getByRole('link', { name: /^Categorie e budget/ }).click()
  await anna.page
    .getByRole('main')
    .getByRole('button', { name: /^Alimentari/ })
    .click()
  await anna.sheet.getByLabel(/^Budget mensile/).fill('250')
  await anna.sheet.getByRole('button', { name: 'Salva', exact: true }).click()
  await expect(anna.page.getByRole('dialog')).toHaveCount(0)
  await more.click()
  await anna.page.getByRole('link', { name: /^Eventi/ }).click()
  await anna.page.getByRole('button', { name: 'Nuovo evento' }).click()
  const dialog = anna.page.getByRole('alertdialog')
  await dialog.getByRole('textbox').fill('Gita')
  await dialog.getByRole('button', { name: 'Crea' }).click()
  await expect(anna.page.getByRole('heading', { name: 'Gita' })).toBeVisible()
  await anna.close()

  await house.refuseWrites(true)
  await anna.offline(false)
  await anna.reopen()
  const card = anna.page.getByRole('alert').filter({ hasText: '2 modifiche non sono state salvate' })
  await expect(card).toContainText('Categoria “Alimentari”: modifica', { timeout: 20_000 })
  await expect(card).toContainText('Evento “Gita”: creazione')
  await anna.goto('/altro/stato')
  await expect(anna.page.getByText('Il server ha rifiutato 2 salvataggi')).toBeVisible()

  await house.refuseWrites(false)
  await anna.goto('/')
  await anna.page.getByRole('button', { name: 'Ho capito' }).last().click()
  await anna.page.getByRole('button', { name: 'Vai a rifarla' }).click()
  await expect(anna.page.getByRole('heading', { name: 'Categorie e budget' })).toBeVisible()
  await anna.goto('/')
  await expect(anna.page.getByText(/Speso a/)).toBeVisible()
  await expect(anna.page.getByRole('alert')).toHaveCount(0)
})

test('una modifica fatta senza rete e arrivata dopo non dà avvisi', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.goto('/altro/categorie')
  await anna.offline(true)
  await anna.page
    .getByRole('main')
    .getByRole('button', { name: /^Alimentari/ })
    .click()
  await anna.sheet.getByLabel(/^Budget mensile/).fill('300')
  await anna.sheet.getByRole('button', { name: 'Salva', exact: true }).click()
  // Seen in the list: it is safe on the phone, and the app can be closed.
  await expect(anna.page.getByRole('main').getByRole('button', { name: /^Alimentari.*300/ })).toBeVisible()
  await anna.close()
  await anna.offline(false)
  await anna.reopen()
  await expect
    .poll(async () => (await house.list('categories')).find((c) => c.id === 'alimentari')?.budgetMonthlyCents, {
      timeout: 20_000,
    })
    .toBe(300_00)
  await anna.goto('/altro/stato')
  await expect(anna.page.getByRole('heading', { name: 'Tutto a posto' })).toBeVisible({ timeout: 20_000 })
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
