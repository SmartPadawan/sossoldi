import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa'
import { buildColors } from './src/theme/palette.ts'
import { onlyTheme, SKINS } from './src/theme/skins.ts'

const baseManifest: Partial<ManifestOptions> = {
  id: '/',
  name: "So'ssoldi",
  short_name: "So'ssoldi",
  description: 'Le spese di casa, sotto controllo (più o meno).',
  lang: 'it',
  dir: 'ltr',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#FBFBF7',
  theme_color: '#FBFBF7',
  categories: ['finance', 'lifestyle'],
  // Shortcut with the app already open: reuse that window (it gets the
  // URL through window.launchQueue) instead of reloading from scratch.
  launch_handler: { client_mode: ['focus-existing', 'auto'] },
  icons: [
    { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    {
      src: '/icons/icon-maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
  shortcuts: [
    {
      name: 'Nuova spesa',
      short_name: 'Nuova spesa',
      description: 'Registra subito una spesa',
      url: '/nuova',
      icons: [{ src: '/icons/shortcut-new-96.png', sizes: '96x96', type: 'image/png' }],
    },
    // Altro › Scorciatoie: the first 3 of the list, by position (the
    // manifest is the same for everyone and Android reads it rarely).
    ...[1, 2, 3].map((n) => ({
      name: `Scorciatoia ${n}`,
      short_name: `Scorciatoia ${n}`,
      description: `La scorciatoia n. ${n} della lista: salva subito la spesa`,
      url: `/scorciatoia/${n}`,
      icons: [{ src: `/icons/shortcut-${n}-96.png`, sizes: '96x96', type: 'image/png' }],
    })),
  ],
}

/**
 * Android share sheet: a photo from the gallery or camera becomes a new
 * expense with that receipt (the SW keeps it, see runtimeCaching). Only
 * where photos are on (see photosEnabled in src/firebase/config.ts).
 */
const shareTarget: Partial<ManifestOptions> = {
  share_target: {
    action: '/condividi',
    method: 'POST',
    enctype: 'multipart/form-data',
    params: { files: [{ name: 'photo', accept: ['image/*'] }] },
  },
}

/**
 * The same app with other colors: Android paints the strip behind the gesture
 * bar (and the launch screen) with the manifest's, so src/theme/theme.ts
 * links the one of the skin chosen, dark when the theme is.
 */
function colorManifests(manifest: Partial<ManifestOptions>): Plugin {
  return {
    name: 'color-manifests',
    apply: 'build',
    generateBundle() {
      const emit = (name: string, color: string) =>
        this.emitFile({
          type: 'asset',
          fileName: `${name}.webmanifest`,
          source: JSON.stringify({ ...manifest, background_color: color, theme_color: color }),
        })
      emit('manifest-dark', '#161D33')
      for (const skin of SKINS.filter((s) => s.id !== 'classica')) {
        const only = onlyTheme(skin)
        emit(`manifest-${skin.id}`, buildColors(skin, skin, only ?? 'light')['--bg'])
        if (!only) emit(`manifest-${skin.id}-dark`, buildColors(skin, skin, 'dark')['--bg'])
      }
    },
  }
}

/**
 * main.tsx imports the app only after checking the configuration, so the
 * browser would discover its files in a second round, and Firebase with them:
 * index.html names them all, to download everything at once.
 */
function preloadApp(): Plugin {
  return {
    name: 'preload-app',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const files = new Set<string>()
        const add = (fileName: string) => {
          const chunk = bundle?.[fileName]
          if (files.has(fileName) || chunk?.type !== 'chunk') return
          files.add(fileName)
          chunk.imports.forEach(add)
        }
        for (const chunk of Object.values(bundle ?? {})) {
          if (
            chunk.type === 'chunk' &&
            chunk.isDynamicEntry &&
            /\/src\/(App|auth\/AuthProvider)\.tsx$/.test(chunk.facadeModuleId ?? '')
          ) {
            add(chunk.fileName)
          }
        }
        if (files.size === 0) throw new Error('preload-app: App.tsx not found')
        return [...files]
          .filter((file) => !html.includes(file))
          .map((file) => ({
            tag: 'link',
            attrs: { rel: 'modulepreload', crossorigin: true, href: `/${file}` },
            injectTo: 'head' as const,
          }))
      },
    },
  }
}

// PWA strategy: generateSW.
// Everything the app needs offline is either a build asset (precached) or a
// Google Fonts file (runtime cache). Firestore handles its own offline cache in
// IndexedDB and the receipt upload queue lives in the page (idb-keyval), so we
// don't need custom service worker code: Workbox's generated SW is simpler and
// safer to maintain than injectManifest. The one exception, the share target
// (a POST the page can't receive), is a small inline route handler below.
export default defineConfig(({ mode }) => {
  const photos = Boolean(loadEnv(mode, process.cwd()).VITE_FIREBASE_STORAGE_BUCKET)
  const manifest = photos ? { ...baseManifest, ...shareTarget } : baseManifest
  return {
    build: {
      // The Firebase SDK (Auth + Firestore) alone is ~550 kB minified.
      chunkSizeWarningLimit: 700,
      rolldownOptions: {
        output: {
          // Few files instead of a hundred: they compress better and arrive sooner.
          // Libraries change rarely, so app updates don't download them again.
          // What only a few screens use stays with them (minShareCount), and the
          // parts of motion loaded on demand stay apart.
          codeSplitting: {
            groups: [
              { name: 'firebase', priority: 4, test: /node_modules[\\/](@firebase|firebase)[\\/]/ },
              { name: 'react', priority: 3, test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
              { name: 'libraries', priority: 2, minShareCount: 4, test: /node_modules[\\/]/ },
              { name: 'shared', priority: 1, minShareCount: 4, test: /[\\/]src[\\/]/ },
            ],
          },
        },
      },
    },
    plugins: [
      react(),
      colorManifests(manifest),
      preloadApp(),
      VitePWA({
        strategies: 'generateSW',
        // "prompt": the new SW waits until the user taps "Aggiorna".
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['brand/*.svg', 'icons/favicon.svg', 'animations/*.svg'],
        manifest,
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
          // Fallback animation URLs carry ?play=N: still served from the precache.
          ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^play$/],
          navigateFallback: '/index.html',
          // /__/ is reserved by Firebase Hosting (auth handler, init.json):
          // it must always reach the network, never the SPA shell.
          navigateFallbackDenylist: [/^\/__\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Share target: keep the shared photo for the page (Cache Storage),
              // then open the app on it. Serialized into sw.js: self-contained.
              urlPattern: ({ url, request }) => request.method === 'POST' && url.pathname === '/condividi',
              method: 'POST',
              handler: async ({ request }) => {
                const form = await request.formData()
                const photo = form.get('photo')
                if (photo && typeof photo !== 'string') {
                  // `caches` of the service worker (this config is typed without the DOM lib).
                  type Store = {
                    open: (name: string) => Promise<{ put: (key: string, value: Response) => Promise<void> }>
                  }
                  const cache = await (globalThis as unknown as { caches: Store }).caches.open('shared-photo')
                  await cache.put(
                    '/shared-photo',
                    new Response(photo, {
                      headers: {
                        'content-type': photo.type || 'image/jpeg',
                        'x-file-name': encodeURIComponent(photo.name),
                      },
                    }),
                  )
                }
                return Response.redirect('/?condiviso=1', 303)
              },
            },
            {
              // Receipt photos seen once stay viewable offline. <img> loads are
              // opaque (no CORS on the bucket), hence status 0; few entries
              // because browsers pad opaque responses in the storage quota.
              urlPattern: ({ url, request }) =>
                url.origin === 'https://firebasestorage.googleapis.com' && request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: 'receipts',
                expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 180 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'google-fonts-css' },
            },
            {
              urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-files',
                expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: { enabled: false },
      }),
    ],
  }
})
