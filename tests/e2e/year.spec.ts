import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'

/** A year with something every month, and twice as much in August. */
function year(y: number, cents: number) {
  return Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [
      `y${y}m${i + 1}`,
      expenseDoc({
        title: 'Spesa',
        date: `${y}-${String(i + 1).padStart(2, '0')}-05`,
        amountCents: i === 7 ? cents * 2 : cents,
      }),
    ]),
  )
}

test('a gennaio la Home racconta l’anno finito, e la pagina resta in Analisi', async ({ house, phone }) => {
  const y = Number(day().slice(0, 4))
  const at = new Date()
  await house.write('events', {
    mare: {
      name: 'Al mare',
      closed: true,
      archived: false,
      createdBy: 'x',
      createdAt: at,
      updatedBy: 'x',
      updatedAt: at,
    },
  })
  await house.write('expenses', {
    ...year(y - 1, 100_00),
    ...year(y, 110_00),
    viaggio: expenseDoc({
      title: 'Traghetto',
      date: `${y}-07-20`,
      categoryId: 'trasporti',
      eventId: 'mare',
      amountCents: 300_00,
    }),
  })
  const anna = await phone(house.anna)
  const card = anna.page.getByRole('region', { name: `Com’è andato il ${y}` })
  await expect(card).toHaveCount(day().slice(5, 7) === '01' ? 1 : 0)

  // With the app closed: Playwright's clock starts from 1970 for a moment, and Firestore would notice.
  await anna.page.goto('about:blank')
  await anna.page.clock.setSystemTime(new Date(`${y + 1}-01-12T10:00:00+01:00`))
  await anna.goto('/')
  await expect(card.getByText(/^1\.730,00/)).toBeVisible()
  await expect(card.getByText(`+33% rispetto al ${y - 1}`)).toBeVisible()
  await card.getByRole('link', { name: 'Guarda l’anno' }).click()

  const main = anna.page.getByRole('main')
  await expect(main.getByText('Il più caro: luglio, 410 €')).toBeVisible()
  await expect(main.getByText('Trasporti: 300 € in più')).toBeVisible()
  await expect(main.getByRole('link', { name: /Al mare/ })).toContainText('300')
  await expect(main.getByText('“Spesa” torna 12 volte')).toBeVisible()

  // The year before has nothing to compare with.
  await main.getByRole('button', { name: String(y - 1), exact: true }).click()
  await expect(main.getByText(`Nel ${y - 2} non c’è niente da confrontare`)).toBeVisible()
  await main.getByRole('button', { name: String(y), exact: true }).click()

  // A month opens its expenses.
  await main.getByRole('button', { name: /^luglio: / }).click()
  await expect(anna.row('Traghetto')).toBeVisible()
  await expect(anna.row('Spesa')).toHaveCount(1)

  // Closed once, the card doesn't come back; the page is still in Analisi.
  await anna.goto('/')
  await card.getByRole('button', { name: 'Chiudi il riepilogo dell’anno' }).click()
  await expect(card).toHaveCount(0)
  await anna.goto('/')
  await expect(anna.page.getByText(/Speso a/)).toBeVisible()
  await expect(card).toHaveCount(0)
  await anna.goto('/analisi')
  await main.getByRole('link', { name: /L’anno in breve/ }).click()
  await expect(main.getByRole('heading', { name: `Com’è andato il ${y}` })).toBeVisible()
})
