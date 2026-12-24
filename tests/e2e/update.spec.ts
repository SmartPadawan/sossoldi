import { expect, test } from './app.ts'
import { hosting } from './hosting.ts'

test('esce una versione nuova: l’app avvisa e con un tocco si aggiorna', async ({ house, phone }) => {
  const site = await hosting()
  try {
    const anna = await phone(house.anna, { serviceWorker: true, signIn: false, site: site.url })
    const release = () => anna.page.locator('meta[name="release"]').getAttribute('content')
    await anna.page.goto('/')
    await anna.page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
    await anna.page.reload()
    expect(await release()).toBe('1')

    site.publish()
    // The old version keeps working until the tap.
    await anna.page.reload()
    expect(await release()).toBe('1')
    await expect(anna.page.getByText(/È pronta una nuova versione/)).toBeVisible()
    await anna.page.getByRole('button', { name: 'Aggiorna', exact: true }).click()
    await expect.poll(() => release().catch(() => null)).toBe('2')
    await expect(anna.page.getByText(/È pronta una nuova versione/)).toHaveCount(0)
  } finally {
    site.close()
  }
})
