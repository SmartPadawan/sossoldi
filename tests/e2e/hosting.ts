import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect } from '@playwright/test'

const DIST = '.e2e/dist'
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
}

/** The built app on a port of its own, where a new version can come out, or the site disappear, during the test. */
export async function hosting() {
  let release = 1
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const send = async () => {
      const file = extname(path) ? path : '/index.html'
      let body = await readFile(join(DIST, file))
      if (file === '/index.html') {
        body = Buffer.from(body.toString().replace('</head>', `<meta name="release" content="${release}"></head>`))
      }
      if (file === '/sw.js') {
        // The next version: another index.html, with another fingerprint.
        const script = body.toString()
        const next = script.replace(/(url:"index\.html",revision:")[^"]*/, `$1r${release}`)
        expect(next, 'index.html in the precache').not.toBe(script)
        body = Buffer.from(next)
      }
      response.writeHead(200, {
        'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
      })
      response.end(body)
    }
    send().catch(() => response.writeHead(404).end())
  })
  await new Promise<void>((done) => server.listen(0, 'localhost', done))
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/`,
    publish: () => void release++,
    close: () => {
      server.close()
      server.closeAllConnections()
    },
  }
}
