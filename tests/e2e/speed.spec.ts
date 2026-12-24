import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { day, expect, test } from './app.ts'
import { expenseDoc } from './db.ts'

test('il primo avvio scarica poco, e tutto insieme', async () => {
  const html = await readFile('.e2e/dist/index.html', 'utf8')
  const files = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1])
  // The app and Firebase are named in the page, not discovered later.
  expect(files.some((f) => f.includes('/firebase-'))).toBe(true)
  expect(files.some((f) => f.includes('/App-'))).toBe(true)
  let bytes = 0
  for (const file of files) bytes += gzipSync(await readFile(`.e2e/dist/${file}`)).length
  // About 520 kB on 23/12/2026. Before raising it: can what grew load later, on demand?
  expect(bytes).toBeLessThan(560_000)
})

test('Movimenti disegna solo le prime righe, anche se lo storico arriva prima delle spese recenti', async ({
  house,
  phone,
}) => {
  await house.write(
    'expenses',
    Object.fromEntries(
      Array.from({ length: 1000 }, (_, i) => [`e${i}`, expenseDoc({ title: `Voce ${i}`, date: day(-(i >> 2)) })]),
    ),
  )
  const anna = await phone(house.anna)
  await anna.goto('/movimenti')
  await expect(anna.row('Voce 0')).toBeVisible()
  // Until the history is written on the phone: the next time it is read at once.
  await expect
    .poll(() =>
      anna.page.evaluate(async () => {
        if (!(await indexedDB.databases()).some((d) => d.name === 'sossoldi-history')) return 0
        return new Promise<number>((resolve, reject) => {
          const request = indexedDB.open('sossoldi-history')
          request.onerror = () => reject(request.error)
          request.onsuccess = () => {
            const keys = request.result.transaction('expenses').objectStore('expenses').getAllKeys()
            keys.onsuccess = () => {
              request.result.close()
              resolve(keys.result.length)
            }
          }
        })
      }),
    )
    // The head and at least one year.
    .toBeGreaterThan(1)
  // Firestore's own cache opens a second late, as on a slow phone.
  await anna.page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB)
    indexedDB.open = (name, version) => {
      const request = open(name, version)
      if (name.startsWith('firestore/')) {
        Object.defineProperty(request, 'onsuccess', {
          set(then: (event: Event) => void) {
            request.addEventListener('success', (event) => setTimeout(() => then.call(request, event), 1000))
          },
        })
      }
      return request
    }
  })
  await anna.goto('/movimenti')
  await expect(anna.row('Voce 0')).toBeVisible()
  await anna.page.waitForTimeout(500)
  expect(await anna.page.getByRole('main').locator('li').count()).toBeLessThanOrEqual(130)
})
