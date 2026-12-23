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
  const from = (await handle(first).boundingBox())!
  const to = (await handle(third).boundingBox())!
  const x = from.x + from.width / 2
  await anna.page.mouse.move(x, from.y + from.height / 2)
  await anna.page.mouse.down()
  await anna.page.mouse.move(x, to.y + to.height * 0.6, { steps: 25 })
  await anna.page.mouse.up()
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
  const anna = await phone(house.anna)
  await anna.goto('/altro/backup')
  const [download] = await Promise.all([
    anna.page.waitForEvent('download'),
    anna.page.getByRole('button', { name: 'Esporta tutto in JSON' }).click(),
  ])
  const file = await download.path()
  const backup = JSON.parse(await readFile(file, 'utf8')) as { expenses: { title: string }[]; categories: unknown[] }
  expect(backup.expenses.map((e) => e.title)).toEqual(['Da salvare'])
  expect(backup.categories.length).toBeGreaterThan(20)

  await house.remove('expenses', 'a')
  await anna.page.locator('input[type=file]').setInputFiles(file)
  await anna.page.getByRole('button', { name: 'Ripristina', exact: true }).click()
  await expect.poll(async () => (await house.expense('Da salvare'))?.amountCents).toBe(777)
  await anna.goto('/movimenti')
  await anna.page.getByRole('searchbox').fill('salvare')
  await expect(anna.row('Da salvare')).toBeVisible()
})
