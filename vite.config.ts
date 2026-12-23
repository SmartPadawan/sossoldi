import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa'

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
 * The same app with dark colors: Android paints the strip behind the gesture
 * bar (and the launch screen) with the manifest's, so src/theme/theme.ts
 * links this one when the theme chosen is dark.
 */
function darkManifest(manifest: Partial<ManifestOptions>): Plugin {
  return {
    name: 'dark-manifest',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest-dark.webmanifest',
        source: JSON.stringify({ ...manifest, background_color: '#161D33', theme_color: '#161D33' }),
      })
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
          // Vendor chunks change rarely: app updates don't re-download them.
          codeSplitting: {
            groups: [
              { name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/ },
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
              { name: 'motion', test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/ },
            ],
          },
        },
      },
    },
    plugins: [
      react(),
      darkManifest(manifest),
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
                  type Store = { open: (name: string) => Promise<{ put: (key: string, value: Response) => Promise<void> }> }
                  const cache = await (globalThis as unknown as { caches: Store }).caches.open('shared-photo')
                  await cache.put(
                    '/shared-photo',
                    new Response(photo, {
                      headers: { 'content-type': photo.type || 'image/jpeg', 'x-file-name': encodeURIComponent(photo.name) },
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
                expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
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
