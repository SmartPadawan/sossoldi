import { expect, test as base, type BrowserContext, type Locator, type Page } from '@playwright/test'
import { House } from './db.ts'
import { E2E_HOUSES, housesOf } from './houses.ts'

/** Browser noise that isn't a defect of the app: offline requests, fonts left out. */
const NOISE =
  /net::ERR_|Failed to load resource|fonts\.g|WebChannelConnection|client is offline|Could not reach Cloud Firestore|Cross-Origin-Opener/

/**
 * Safari's own: a viewport option it doesn't know, and requests to the emulators
 * cut short by leaving the page or going offline.
 */
const SAFARI_NOISE =
  /Viewport argument key "interactive-widget"|\/127\.0\.0\.1:\d+\/.* due to access control checks|Beacon API cannot load http:\/\/127\.0\.0\.1:/

function isNoise(text: string): boolean {
  return NOISE.test(text) || SAFARI_NOISE.test(text)
}

/** One phone: its own browser profile, with the app signed in. */
export class Phone {
  page: Page
  readonly context: BrowserContext
  private readonly problems: string[]
  /** Not failures, but told when a test fails: they often say why. */
  readonly warnings: string[] = []

  constructor(context: BrowserContext, page: Page, problems: string[]) {
    this.context = context
    this.page = page
    this.problems = problems
    this.watch(page)
  }

  private watch(page: Page) {
    page.on('pageerror', (error) => {
      if (!SAFARI_NOISE.test(error.message)) this.problems.push(`pageerror: ${error.message}`)
    })
    page.on('console', (m) => {
      if (isNoise(m.text())) return
      if (m.type() === 'error') this.problems.push(`console: ${m.text().slice(0, 300)}`)
      if (m.type() === 'warning') this.warnings.push(m.text().slice(0, 300))
    })
  }

  async signIn(email: string): Promise<void> {
    await this.page.goto('/')
    await this.page.waitForFunction(() => '__emulatorSignIn' in window)
    await this.page.evaluate(
      (e) =>
        (window as unknown as { __emulatorSignIn: (email: string, name: string) => unknown }).__emulatorSignIn(e, e),
      email,
    )
  }

  /** Home, with the month's total loaded. */
  async ready(): Promise<void> {
    await expect(this.page.getByRole('navigation')).toBeVisible()
    await expect(this.page.getByText(/Speso a/)).toBeVisible()
    // The emulators are slow with a thousand expenses, more so with other tests running.
    await expect(this.page.locator('#home-total ~ p').first()).toBeVisible({ timeout: 25_000 })
  }

  async goto(path: string): Promise<void> {
    await this.page.goto(path)
    await expect(this.page.getByRole('navigation')).toBeVisible()
  }

  offline(on: boolean): Promise<void> {
    return this.context.setOffline(on)
  }

  /** Closes the app, as from the list of recent apps. */
  async close(): Promise<void> {
    await this.page.close()
  }

  async reopen(path = '/'): Promise<void> {
    this.page = await this.context.newPage()
    this.watch(this.page)
    await this.goto(path)
  }

  /** The sheet or dialog on screen. */
  get sheet(): Locator {
    return this.page.getByRole('dialog').last()
  }

  async openNewExpense(): Promise<void> {
    await this.page.getByRole('navigation').getByRole('button', { name: 'Nuova spesa' }).click()
    await expect(this.sheet.getByRole('heading', { name: 'Nuova spesa' })).toBeVisible()
  }

  async addExpense(title: string, amount: string, category = 'Alimentari'): Promise<void> {
    await this.openNewExpense()
    await this.sheet.getByLabel('Importo').fill(amount)
    await this.sheet.getByLabel(/^Titolo/).fill(title)
    await this.sheet.getByRole('button', { name: category, exact: true }).first().click()
    await this.save()
  }

  async save(): Promise<void> {
    await this.sheet.getByRole('button', { name: 'Salva', exact: true }).click()
    await expect(this.page.getByRole('heading', { name: /Nuova spesa|Modifica spesa/ })).toHaveCount(0)
  }

  /** The row of an expense in a list. */
  row(title: string): Locator {
    return this.page.getByRole('main').getByRole('listitem').filter({ hasText: title })
  }

  total(): Locator {
    return this.page.locator('#home-total ~ p').first()
  }
}

interface Fixtures {
  /** Opens the app on a new phone, signed in as this person. */
  phone: (email: string, options?: PhoneOptions) => Promise<Phone>
  /** Emptied before each test. */
  house: House & { anna: string; marco: string }
  guestHouse: House & { guest: string }
}

interface PhoneOptions {
  serviceWorker?: boolean
  signIn?: boolean
  /** Where the app is, if not at the usual address (see hosting.ts). */
  site?: string
  /** Pretends to be an iPhone, in Safari or opened from its icon (the engine stays the one of the run). */
  iphone?: 'browser' | 'installed'
}

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'

export const test = base.extend<Fixtures>({
  // Playwright wants a destructured first argument, even empty.
  house:
    // oxlint-disable-next-line eslint/no-empty-pattern
    async ({}, provide, info) => {
      const { id, anna, marco } = housesOf(info.parallelIndex)
      const house = Object.assign(new House(id), { anna, marco })
      await house.clear()
      await provide(house)
    },
  // Playwright wants a destructured first argument, even empty.
  guestHouse:
    // oxlint-disable-next-line eslint/no-empty-pattern
    async ({}, provide, info) => {
      const { guestId, guest } = housesOf(info.parallelIndex)
      const house = Object.assign(new House(guestId), { guest })
      await house.clear()
      await provide(house)
    },
  phone: async ({ browser, contextOptions, baseURL }, provide, info) => {
    const contexts: BrowserContext[] = []
    const problems: string[] = []
    const phones: Phone[] = []
    await provide(async (email, { serviceWorker = false, signIn = true, site, iphone } = {}) => {
      const context = await browser.newContext({
        ...contextOptions,
        baseURL: site ?? baseURL,
        viewport: info.project.use.viewport,
        hasTouch: true,
        locale: 'it-IT',
        timezoneId: 'Europe/Rome',
        serviceWorkers: serviceWorker ? 'allow' : 'block',
        userAgent: iphone ? IPHONE : info.project.use.userAgent,
        isMobile: info.project.use.isMobile,
        deviceScaleFactor: info.project.use.deviceScaleFactor,
      })
      if (iphone === 'installed') {
        await context.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
      }
      contexts.push(context)
      // Nothing outside this computer.
      await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort())
      const phone = new Phone(context, await context.newPage(), problems)
      phones.push(phone)
      if (signIn) {
        await phone.signIn(email)
        await phone.ready()
        // The first time the app prepares the categories: let it finish.
        const id = E2E_HOUSES.find((h) => h.emails.includes(email))?.id ?? ''
        await expect.poll(async () => (await new House(id).list('categories')).length).toBeGreaterThan(20)
      }
      return phone
    })
    await Promise.all(contexts.map((c) => c.close()))
    const warnings = phones.flatMap((p) => p.warnings)
    if (info.status !== info.expectedStatus && warnings.length) console.log(`${info.title}\n${warnings.join('\n')}`)
    expect(problems, 'errors in the browser console').toEqual([])
  },
})

export { expect }

/** "2026-12-23" in Rome, moved by some days. */
export function day(offset = 0): string {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date())
  const date = new Date(`${today}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}
