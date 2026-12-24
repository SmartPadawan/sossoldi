import { readFile } from 'node:fs/promises'
import { expect, test } from './app.ts'

test('iPhone: nel browser dice di metterla prima in Home; se Google tace, c’è un altro modo', async ({
  house,
  phone,
}) => {
  const browser = await phone(house.anna, { iphone: 'browser', signIn: false })
  await browser.page.goto('/')
  await expect(browser.page.getByRole('heading', { name: 'Su iPhone, prima mettila in Home' })).toBeVisible()

  const icon = await phone(house.anna, { iphone: 'installed', signIn: false })
  await icon.page.goto('/')
  const enter = icon.page.getByRole('button', { name: 'Accedi con Google' })
  await expect(enter).toBeVisible()
  await expect(icon.page.getByText('prima mettila in Home')).toHaveCount(0)
  // Google's code never answers: from here it looks like its window closed without a word.
  await icon.page.route(/apis\.google\.com/, () => undefined)
  await enter.click()
  await expect(icon.page.getByRole('button', { name: 'Accesso in corso…' })).toBeDisabled()
  await expect(icon.page.getByRole('button', { name: 'Prova in un altro modo' })).toBeVisible()
  await expect(enter).toBeEnabled()
})

test('iPhone: il backup si salva con Condividi, perché lì i download non funzionano', async ({ house, phone }) => {
  const anna = await phone(house.anna, { iphone: 'installed' })
  await anna.page.addInitScript(() => {
    navigator.canShare = () => true
    navigator.share = async (data) => {
      // As Safari does: only right after a tap.
      if (!navigator.userActivation.isActive) throw new DOMException('No tap', 'NotAllowedError')
      Object.assign(window, { shared: await data?.files?.[0]?.text(), sharedName: data?.files?.[0]?.name })
    }
  })
  await anna.goto('/altro/backup')
  await anna.page.getByRole('button', { name: 'Scarica il file' }).click()
  await anna.page.getByRole('button', { name: 'Salva', exact: true }).click()
  await expect
    .poll(() => anna.page.evaluate(() => (window as { sharedName?: string }).sharedName))
    .toMatch(/^sossoldi-backup-.*\.json$/)
  const text = await anna.page.evaluate(() => (window as { shared?: string }).shared ?? '')
  expect((JSON.parse(text) as { app: string }).app).toBe('sossoldi')
  await expect.poll(async () => (await house.list('settings'))[0]?.lastManualAt).toBeTruthy()
})

test('iPhone: con la tastiera aperta il pulsante Salva resta visibile', async ({ house, phone }) => {
  const anna = await phone(house.anna, { iphone: 'installed' })
  // No keyboard comes up in a test: the page is told what Safari says when there is one.
  await anna.page.addInitScript(() => {
    const seen = Object.assign(new EventTarget(), { height: window.innerHeight, offsetTop: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: seen })
  })
  await anna.goto('/')
  await anna.openNewExpense()
  const save = anna.sheet.getByRole('button', { name: 'Salva', exact: true })
  const height = await anna.page.evaluate(() => document.documentElement.clientHeight)
  const keyboard = (px: number) =>
    anna.page.evaluate((k) => {
      const seen = window.visualViewport as unknown as EventTarget & { height: number }
      seen.height = document.documentElement.clientHeight - k
      seen.dispatchEvent(new Event('resize'))
    }, px)
  const bottom = async () => {
    const box = await save.boundingBox()
    return (box?.y ?? 0) + (box?.height ?? 0)
  }
  await keyboard(336)
  await expect.poll(bottom).toBeLessThanOrEqual(height - 336)
  const top = (await anna.sheet.boundingBox())?.y ?? -1
  expect(top).toBeGreaterThanOrEqual(0)
  await keyboard(0)
  await expect.poll(bottom).toBeGreaterThan(height - 200)
})

test('l’icona per iPhone non ha parti trasparenti', async ({ house, phone }) => {
  const anna = await phone(house.anna, { signIn: false })
  const icon = (await readFile('public/icons/apple-touch-icon.png')).toString('base64')
  await anna.page.goto('/')
  const alpha = await anna.page.evaluate(async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 180
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    return Math.min(...context.getImageData(0, 0, 180, 180).data.filter((_, i) => i % 4 === 3))
  }, icon)
  expect(alpha).toBe(255)
})
