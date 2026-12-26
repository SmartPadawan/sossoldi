import AxeBuilder from '@axe-core/playwright'
import { onlyTheme, SKINS } from '../../src/theme/skins.ts'
import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'

test('la skin e i suoi colori si cambiano subito, e restano quando l’app si riapre', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  const root = () =>
    anna.page.evaluate(() => {
      const html = document.documentElement
      const color = (name: string) => getComputedStyle(html).getPropertyValue(name)
      return {
        skin: html.dataset.skin,
        primary: color('--primary'),
        accent: color('--accent'),
        bar: document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content === color('--bg'),
      }
    })
  await anna.page.emulateMedia({ colorScheme: 'light' })
  await anna.goto('/altro/aspetto')
  await anna.page.getByRole('link', { name: /^Skin/ }).click()
  const base = anna.page.getByRole('group', { name: /^Colore base/ })
  const accent = anna.page.getByRole('group', { name: /^Colore accento/ })

  await anna.page.getByRole('radio', { name: 'Moka' }).check({ force: true })
  expect(await root()).toEqual({ skin: 'moka', primary: '#5c3a26', accent: '#e0a45c', bar: true })
  await base.getByRole('radio', { name: 'Bosco' }).check({ force: true })
  await accent.getByLabel(/Un altro colore/).fill('#ff00aa')
  const mine = { skin: 'moka', primary: '#2f6b3c', accent: '#ff00aa', bar: true }
  expect(await root()).toEqual(mine)

  // Already there before the app's own code runs.
  await anna.page.route(/\/assets\//, (route) => route.abort())
  await anna.page.goto('/')
  expect(await anna.page.evaluate(() => document.documentElement.dataset.skin)).toBe('moka')
  await anna.page.unroute(/\/assets\//)
  await anna.close()
  await anna.reopen('/altro/aspetto/skin')
  expect(await root()).toEqual(mine)
  await expect(anna.page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest-moka.webmanifest')

  // Each skin keeps its own colors.
  await anna.page.getByRole('radio', { name: 'Lido' }).check({ force: true })
  expect((await root()).primary).toBe('#b8470f')
  await anna.page.getByRole('radio', { name: 'Moka' }).check({ force: true })
  expect(await root()).toEqual(mine)
  await anna.page.getByRole('button', { name: 'Torna ai colori originali' }).click()
  expect((await root()).primary).toBe('#5c3a26')
  await anna.page.getByRole('radio', { name: 'Classica' }).check({ force: true })
  expect(await root()).toEqual({ skin: undefined, primary: '#007991', accent: '#e9d985', bar: false })
})

test('una skin solo scura porta con sé il tema, e lo restituisce quando la si cambia', async ({ house, phone }) => {
  const anna = await phone(house.anna)
  await anna.page.emulateMedia({ colorScheme: 'light' })
  const theme = () => anna.page.evaluate(() => document.documentElement.dataset.theme)
  await anna.goto('/altro/aspetto/skin')
  await anna.page.getByRole('radio', { name: 'Neon' }).check({ force: true })
  expect(await theme()).toBe('dark')
  await anna.goto('/altro/aspetto')
  expect(await theme()).toBe('dark')
  await expect(anna.page.getByText('La skin Neon è solo scura')).toBeVisible()
  await expect(anna.page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest-neon.webmanifest')
  await anna.goto('/altro/aspetto/skin')
  await anna.page.getByRole('radio', { name: 'Moka' }).check({ force: true })
  expect(await theme()).toBe('light')
})

/** A few skins per test, or on Safari's engine one would last minutes. */
const GROUPS = (['light', 'dark'] as const).flatMap((scheme) => {
  const skins = SKINS.slice(1).filter((skin) => (onlyTheme(skin) ?? scheme) === scheme)
  return [skins.slice(0, 5), skins.slice(5)].map((group) => ({ scheme, ids: group.map((s) => s.id) }))
})

for (const { scheme, ids } of GROUPS) {
  test(`le skin si leggono bene (${scheme === 'light' ? 'chiaro' : 'scuro'}: ${ids.join(', ')})`, async ({
    house,
    phone,
  }) => {
    test.setTimeout(150_000)
    await house.write('expenses', {
      a: expenseDoc({ title: 'Mercato', date: day(), amountCents: 123_456 }),
      b: expenseDoc({ title: 'Luce', date: day(-1), categoryId: 'casa' }),
    })
    const anna = await phone(house.anna)
    await anna.page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page: anna.page }).withRules(['color-contrast']).analyze()
      const nodes = violations.flatMap((v) => v.nodes.map((n) => `${n.target.join(' ')}: ${n.any[0]?.message}`))
      expect.soft(nodes, where).toEqual([])
      const overflow = await anna.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect.soft(overflow, `${where}: horizontal scroll`).toBeLessThanOrEqual(0)
    }
    for (const id of ids) {
      await test.step(id, async () => {
        await anna.goto('/altro/aspetto/skin')
        await anna.page.locator(`input[value="${id}"]`).check({ force: true })
        await check(`${id}: skin`)
        await anna.goto('/analisi')
        await expect(anna.page.getByText('Speso nel periodo')).toBeVisible()
        await check(`${id}: Analisi`)
        await anna.goto('/')
        await expect(anna.row('Luce')).toBeVisible()
        await check(`${id}: Home`)
        await anna.openNewExpense()
        await check(`${id}: Nuova spesa`)
      })
    }
  })
}
