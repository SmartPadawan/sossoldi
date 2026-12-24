import { readFile } from 'node:fs/promises'
import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'

test('una spesa ricorrente si registra da sola, una bolletta aspetta l’importo vero', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  const newRecurring = async (name: string, amount: string, variable: boolean) => {
    await anna.goto('/altro/ricorrenti')
    await anna.page.getByRole('button', { name: 'Nuova ricorrente' }).first().click()
    await anna.sheet.getByLabel(/^(Nome|Titolo)/).fill(name)
    if (variable) await anna.sheet.getByRole('button', { name: /Variabile/ }).click()
    await anna.sheet.getByLabel(/^(Importo|Stima)/).fill(amount)
    await anna.sheet.getByRole('button', { name: 'Alimentari', exact: true }).click()
    await anna.sheet.getByLabel(/^Giorno/).selectOption(String(Number(day().slice(8))))
    await anna.sheet.getByRole('button', { name: /^Salva/ }).click()
    await expect(anna.page.getByRole('dialog')).toHaveCount(0)
  }
  await newRecurring('Affitto', '600', false)
  await expect.poll(async () => (await house.expense('Affitto'))?.status).toBe('confirmed')
  await newRecurring('Luce', '80', true)
  await expect.poll(async () => (await house.expense('Luce'))?.status).toBe('pending')

  await anna.goto('/')
  await expect(anna.total()).toHaveText(/^600,00/)
  const due = anna.page.getByRole('region', { name: /Da confermare/ })
  await due.getByRole('button', { name: 'Conferma', exact: true }).click()
  await anna.sheet.getByLabel('Importo').fill('91,20')
  await anna.sheet.getByRole('button', { name: 'Conferma', exact: true }).click()
  await expect(due).toHaveCount(0)
  await expect(anna.total()).toHaveText(/^691,20/)
  // Opening the app again must not register them twice.
  await anna.close()
  await anna.reopen()
  await expect(anna.total()).toHaveText(/^691,20/)
  expect(await house.list('expenses')).toHaveLength(2)
})

test('una scorciatoia salva la spesa con un tocco', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.goto('/altro/scorciatoie')
  await anna.page.getByRole('button', { name: 'Nuova scorciatoia' }).click()
  await anna.sheet.getByLabel('Nome').fill('Caffè')
  await anna.sheet.getByLabel(/^Importo/).fill('1,20')
  await anna.sheet.getByRole('button', { name: 'Alimentari', exact: true }).click()
  await anna.sheet.getByRole('button', { name: 'Salva scorciatoia' }).click()
  await expect.poll(async () => (await house.list('shortcuts')).length).toBe(1)
  await anna.goto('/')
  await anna.page.getByRole('main').getByRole('button', { name: /Caffè/ }).first().click()
  await expect(anna.total()).toHaveText(/^1,20/)
  await expect.poll(async () => (await house.expense('Caffè'))?.amountCents).toBe(120)
})

test('le sottocategorie si riordinano trascinandole', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  const order = async () => {
    const subs = (await house.list('categories')).filter((c) => c.parentId === 'casa')
    return subs.sort((a, b) => Number(a.order) - Number(b.order)).map((c) => c.name as string)
  }
  const [first, second, third] = await order()
  await anna.goto('/altro/categorie')
  const handle = (name: string) => anna.page.getByRole('button', { name: `Trascina per spostare ${name}`, exact: true })
  // The mouse only reaches what is on screen, and an iPhone's screen is short.
  await handle(third).evaluate((button) => button.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const from = (await handle(first).boundingBox())!
  const to = (await handle(third).boundingBox())!
  const x = from.x + from.width / 2
  const y = from.y + from.height / 2
  const mouse = anna.page.mouse
  // The code that drags arrives just after the page: pick the row up until it follows.
  const row = anna.page
    .getByRole('listitem')
    .filter({ has: handle(first) })
    .last()
  await expect(async () => {
    await mouse.up()
    await mouse.move(x, y)
    await mouse.down()
    await mouse.move(x, y + 10, { steps: 5 })
    await expect(row).toHaveAttribute('style', /translateY/, { timeout: 500 })
  }).toPass()
  await mouse.move(x, to.y + to.height * 0.6, { steps: 25 })
  // Let go as a finger does: once the row is seen in its place.
  const top = async (name: string) => (await handle(name).boundingBox())!.y
  let nudge = 0
  await expect
    .poll(async () => {
      nudge = 1 - nudge
      await mouse.move(x, to.y + to.height * 0.6 + nudge)
      return (await top(second)) < (await top(third)) && (await top(third)) < (await top(first))
    })
    .toBe(true)
  await mouse.up()
  await expect.poll(async () => (await order()).slice(0, 3)).toEqual([second, third, first])
})

test('il budget di una categoria si vede in Home', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.goto('/altro/categorie')
  await anna.page
    .getByRole('main')
    .getByRole('button', { name: /^Alimentari/ })
    .click()
  await anna.sheet.getByLabel(/^Budget mensile/).fill('100')
  await anna.save()
  await expect
    .poll(async () => (await house.list('categories')).find((c) => c.id === 'alimentari')?.budgetMonthlyCents)
    .toBe(100_00)
  await anna.goto('/')
  await anna.addExpense('Spesa grande', '85')
  await expect(anna.page.getByRole('main').getByText('85%')).toBeVisible()
})

test('i consumi di un’auto si calcolano da due pieni', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.goto('/altro/auto')
  await anna.page.getByRole('button', { name: 'Aggiungi un’auto' }).first().click()
  await anna.sheet.getByLabel('Nome').fill('Panda')
  await anna.sheet.getByRole('button', { name: 'Benzina', exact: true }).click()
  await anna.sheet.getByLabel(/^Km del contachilometri/).fill('10000')
  await anna.save()
  await expect.poll(async () => (await house.list('cars')).length).toBe(1)
  const [car] = await house.list('cars')

  const refuel = (km: number, litres: number, date: string) =>
    expenseDoc({
      title: 'Benzina',
      date,
      amountCents: 6000,
      categoryId: 'trasporti',
      subcategoryId: 'trasporti-carburante',
      carId: car.id,
      odometerKm: km,
      refuel: { energy: 'petrol', quantity: litres * 1000, full: true },
      updatedAt: new Date(),
    })
  await house.write('expenses', { r1: refuel(10_500, 30, day(-10)), r2: refuel(11_100, 30, day(-1)) })
  await anna.goto(`/altro/auto/${car.id}`)
  // 600 km with 30 litres.
  await expect(
    anna.page
      .getByRole('main')
      .getByText(/20(,0)? km\/l/)
      .first(),
  ).toBeVisible()
})

test('importare un estratto conto, riconoscere i doppioni e annullare', async ({ house, phone }) => {
  await house.write('expenses', { mia: expenseDoc({ title: 'Spesa Conad', date: day(-3), amountCents: 1220 }) })
  const anna = await phone(house.anna)
  const it = (offset: number) => day(offset).split('-').reverse().join('/')
  const short = (offset: number) => it(offset).replace(/\/20(\d\d)$/, '/$1')
  const csv = [
    'Data Op.;Data Val.;Causale;Descrizione;Importo;Divisa',
    `${it(-2)};${it(-3)};PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL ${short(-3)} ORE 10:06 C/O CONAD 1234 MILANO ITA;'-12,20;EUR`,
    `${it(-1)};${it(-2)};PAGAMENTO TRAMITE POS;POS CARTA CA DEBIT VISA N. ****1234 DEL ${short(-2)} ORE 20:06 C/O LIDL 0001 MILANO ITA;'-31,00;EUR`,
  ].join('\r\n')
  await anna.goto('/altro/importa')
  await anna.page
    .locator('input[type=file]')
    .setInputFiles({ name: 'conto.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) })
  await anna.page.getByRole('button', { name: 'Controlla i movimenti' }).click()
  await expect(anna.page.getByText('1 già in app')).toBeVisible()
  await anna.page.getByRole('button', { name: /^Importa 1 spes/ }).click()
  await expect.poll(async () => (await house.expense('Lidl'))?.amountCents).toBe(3100)

  await anna.goto('/altro/importa/storico')
  await anna.page.getByRole('button', { name: 'Annulla import' }).click()
  await anna.page.getByRole('button', { name: 'Sì, annulla' }).click()
  await expect.poll(async () => (await house.list('expenses')).map((e) => e.title)).toEqual(['Spesa Conad'])
})

test('il backup contiene tutto e rimette ciò che manca', async ({ house, phone }) => {
  await house.write('expenses', { a: expenseDoc({ title: 'Da salvare', date: day(-400), amountCents: 777 }) })
  await house.write('importRules', {
    bar: {
      key: 'bar',
      categoryId: 'alimentari',
      subcategoryId: null,
      title: 'Bar',
      updatedBy: 'x',
      updatedAt: new Date(),
    },
  })
  const anna = await phone(house.anna)
  await anna.goto('/altro/backup')
  const [download] = await Promise.all([
    anna.page.waitForEvent('download'),
    anna.page.getByRole('button', { name: 'Scarica il file' }).click(),
  ])
  const file = await download.path()
  const backup = JSON.parse(await readFile(file, 'utf8')) as { expenses: { title: string }[]; categories: unknown[] }
  expect(backup.expenses.map((e) => e.title)).toEqual(['Da salvare'])
  expect(backup.categories.length).toBeGreaterThan(20)

  await expect.poll(async () => (await house.list('settings'))[0]?.lastManualAt).toBeTruthy()

  await house.remove('expenses', 'a')
  await house.remove('importRules', 'bar')
  await anna.page.locator('input[type=file]').setInputFiles(file)
  await anna.page.getByRole('button', { name: 'Ripristina', exact: true }).click()
  await expect.poll(async () => (await house.expense('Da salvare'))?.amountCents).toBe(777)
  await expect.poll(async () => (await house.list('importRules')).map((r) => r.title)).toEqual(['Bar'])
  await anna.goto('/movimenti')
  await anna.page.getByRole('searchbox').fill('salvare')
  await expect(anna.row('Da salvare')).toBeVisible()
})

test('il promemoria del backup: ogni quanto si vuole, per tutti e due, finché uno non scarica il file', async ({
  house,
  phone,
}) => {
  const anna = await phone(house.anna)
  const settings = async () => (await house.list('settings'))[0]
  await anna.goto('/altro/backup')
  await anna.page.getByRole('switch', { name: 'Una copia ogni settimana' }).click()
  await expect.poll(async () => (await settings())?.drive).toBe(true)
  await anna.page.getByRole('switch', { name: 'Ricordamelo' }).click()
  await expect.poll(async () => (await settings())?.reminderDays).toBe(30)
  await anna.page.getByRole('button', { name: 'Altro', exact: true }).click()
  await anna.page.getByLabel(/^Ogni quanti giorni/).fill('10')
  await expect.poll(async () => (await settings())?.reminderDays).toBe(10)
  expect(await settings()).toMatchObject({ drive: true, lastManualAt: null })

  // Not yet: it was turned on today.
  const card = (p: typeof anna) => p.page.getByRole('region', { name: 'È ora del backup' })
  await anna.goto('/')
  await expect(anna.page.getByText(/Speso a/)).toBeVisible()
  await expect(card(anna)).toHaveCount(0)

  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000)
  const { id: _id, ...current } = await settings()
  await house.write('settings', {
    backup: { ...current, reminderSince: daysAgo(40), lastManualAt: daysAgo(11), updatedAt: new Date() },
  })
  const marco = await phone(house.marco)
  await expect(card(anna)).toBeVisible()
  await expect(card(marco)).toBeVisible()
  // "Più tardi" counts for one phone only.
  await marco.page.getByRole('button', { name: 'Più tardi' }).click()
  await expect(card(marco)).toHaveCount(0)
  await marco.goto('/')
  await expect(marco.page.getByText(/Speso a/)).toBeVisible()
  await expect(card(marco)).toHaveCount(0)
  await expect(card(anna)).toBeVisible()

  await Promise.all([
    anna.page.waitForEvent('download'),
    card(anna).getByRole('button', { name: 'Scarica il file' }).click(),
  ])
  await expect(card(anna)).toHaveCount(0)
  expect(await settings()).toMatchObject({ drive: true, reminderDays: 10 })
})

test('il backup su Drive dice com’è andata l’ultima copia, o cosa manca', async ({ house, phone }) => {
  const at = (days: number) => new Date(Date.now() - days * 86_400_000)
  const settings = {
    drive: true,
    reminderDays: null,
    reminderSince: null,
    lastManualAt: null,
    updatedBy: 'x',
    updatedAt: at(0),
  }
  await house.write('settings', { backup: settings })
  const anna = await phone(house.anna)
  const main = anna.page.getByRole('main')
  await anna.goto('/altro/backup')
  await expect(main.getByText(/script di Google/)).toBeVisible()

  await house.write('meta', { reports: { canBackup: true, scriptVersion: 'x' } })
  await anna.goto('/altro/backup')
  await expect(main.getByText('La prima copia arriva entro domani mattina.')).toBeVisible()

  const backup = { at: at(2), day: day(-2), url: 'https://drive.google.com/file/d/x/view', expenses: 1234 }
  await house.write('meta', { reports: { canBackup: true, scriptVersion: 'x', backup } })
  await anna.goto('/altro/backup')
  await expect(main.getByText(/^Ultima copia: .*1\.?234 spese\.$/)).toBeVisible()
  await expect(main.getByRole('link', { name: 'Apri su Drive' })).toHaveAttribute('href', backup.url)
  await expect(main.getByRole('alert')).toHaveCount(0)

  await house.write('meta', { reports: { canBackup: true, scriptVersion: 'x', backup: { ...backup, at: at(20) } } })
  await anna.goto('/altro/backup')
  await expect(main.getByRole('alert')).toBeVisible()
})

test('lo stato dell’app: tutto a posto, senza rete, e un resoconto senza dati personali', async ({ house, phone }) => {
  await house.write('expenses', { a: expenseDoc({ title: 'Cena segreta', date: day(-300), amountCents: 98_765 }) })
  const anna = await phone(house.anna)
  await anna.goto('/altro/stato')
  const main = anna.page.getByRole('main')
  await expect(main.getByRole('heading', { name: 'Tutto a posto' })).toBeVisible()
  await expect(main.getByText('collegato adesso')).toBeVisible({ timeout: 20_000 })

  await anna.page.getByRole('button', { name: 'Riscarica le spese passate' }).click()
  await expect(anna.page.getByText('Fatto: 1 spese')).toBeVisible()

  await main.getByText('Guarda cosa contiene').click()
  const report = await main.locator('pre').innerText()
  expect(report).toContain('Storico: 1 spese, completo')
  for (const secret of ['Cena', '98', house.anna, house.anna.split('@')[0]]) expect(report).not.toContain(secret)

  await anna.offline(true)
  await expect(main.getByText('Sei senza rete')).toBeVisible()
  await expect(main.getByText(/^ultimo contatto/)).toBeVisible()
})
