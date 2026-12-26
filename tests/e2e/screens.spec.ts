import AxeBuilder from '@axe-core/playwright'
import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'

/** Every screen, with a word only it shows. */
const SCREENS: [path: string, text: string | RegExp][] = [
  ['/', /Speso a/],
  ['/movimenti', 'Fine della lista'],
  ['/analisi', 'Speso nel periodo'],
  ['/analisi/anno', 'Mese per mese'],
  ['/altro', 'Spese ricorrenti'],
  ['/altro/categorie', 'Economia di casa'],
  ['/altro/scorciatoie', 'Nuova scorciatoia'],
  ['/altro/ricorrenti', 'Affitto'],
  ['/altro/eventi', 'Vacanza al mare'],
  ['/altro/eventi/ev', 'Traghetto'],
  ['/altro/eventi/archivio', /Archivio/],
  ['/altro/auto', 'Panda'],
  ['/altro/auto/panda', 'Scadenze'],
  ['/altro/garanzie', 'Lavatrice'],
  ['/altro/bilancio', /Bilancio/],
  ['/altro/importa', 'Scegli i file'],
  ['/altro/importa/storico', /Import fatti/],
  ['/altro/importa/regole', /Regole/],
  ['/altro/report', 'Ancora nessun report'],
  ['/altro/backup', 'Scarica il file'],
  ['/altro/aspetto', 'Come il telefono'],
  ['/altro/aspetto/skin', 'Colore accento'],
  ['/altro/aspetto/animazioni', /Animazioni/],
  ['/altro/novita', 'In questa versione'],
  ['/altro/stato', 'I dettagli'],
  ['/altro/profilo', 'Nome visualizzato'],
]

for (const scheme of ['light', 'dark'] as const) {
  test(`tutte le schermate si aprono e sono accessibili (${scheme === 'light' ? 'chiaro' : 'scuro'})`, async ({
    house,
    phone,
  }) => {
    test.setTimeout(150_000)
    const at = new Date()
    const stamps = { createdBy: 'someone', createdAt: at, updatedBy: 'someone', updatedAt: at }
    await house.write('events', { ev: { name: 'Vacanza al mare', closed: false, archived: false, ...stamps } })
    await house.write('cars', {
      panda: {
        name: 'Panda',
        icon: 'Car',
        color: 'cerulean',
        fuel: 'petrol',
        plate: '',
        initialKm: 1000,
        startDate: day(-300),
        endDate: null,
        endKm: null,
        documents: { registrationFront: null, registrationBack: null, insurance: null },
        ...stamps,
      },
    })
    await house.write('expenses', {
      a: expenseDoc({ title: 'Traghetto', date: day(-200), eventId: 'ev', amountCents: 12_000 }),
      b: expenseDoc({ title: 'Lavatrice', date: day(-20), warrantyUntil: day(400), amountCents: 45_000 }),
      c: expenseDoc({ title: 'Spesa', date: day() }),
    })
    await house.write('recurring', {
      r: {
        title: 'Affitto',
        amountCents: 60_000,
        amountType: 'fixed',
        categoryId: 'casa',
        subcategoryId: null,
        frequency: { type: 'monthly', dayOfMonth: 1 },
        startDate: day(40),
        endDate: null,
        active: true,
        note: '',
        generatedThrough: day(-1),
        ...stamps,
      },
    })
    await house.write('settings', {
      backup: {
        drive: true,
        reminderDays: 10,
        reminderSince: at,
        lastManualAt: null,
        updatedBy: 'someone',
        updatedAt: at,
      },
    })
    const anna = await phone(house.anna)
    await anna.page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    for (const [path, text] of SCREENS) {
      await test.step(path, async () => {
        await anna.goto(path)
        await expect.soft(anna.page.getByRole('main').getByText(text).first(), path).toBeVisible()
        await expect(anna.page.getByText('Qualcosa si è inceppato')).toHaveCount(0)
        const { violations } = await new AxeBuilder({ page: anna.page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze()
        expect
          .soft(
            violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
            path,
          )
          .toEqual([])
        // Smaller than 16px, an iPhone zooms in at the first tap.
        const small = await anna.page
          .locator('input:not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea')
          .evaluateAll((fields) => fields.filter((f) => parseFloat(getComputedStyle(f).fontSize) < 16).length)
        expect.soft(small, `${path}: fields with small text`).toBe(0)
        // Nothing wider than the phone.
        const overflow = await anna.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect.soft(overflow, `${path}: horizontal scroll`).toBeLessThanOrEqual(0)
      })
    }
  })
}
