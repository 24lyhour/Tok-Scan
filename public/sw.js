/**
 * tok-scan service worker — "Level 1" offline (src/shared/pwa/service-worker.ts registers it).
 *
 * - No internet when opening a page → the offline page (/offline), in the visitor's language.
 *   Pages themselves are never saved: staff always see live orders, tables and money.
 * - The app's files (/_next/static: JavaScript, CSS, fonts) are saved on first use, so screens
 *   open faster. Their names change with every build, so a saved file is never out of date.
 * - Everything else (data, server actions, /api, payments) goes to the server as usual.
 *
 * Version: /sw.js?v=<build id>. A deploy registers a new address → this file installs again and
 * deletes the old deploy's saved files. 'dev' (local): only the offline page is saved.
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev'
// These two must match src/shared/pwa/service-worker.ts (checked by offline-page.test.ts)
const CACHE_PREFIX = 'tok-scan-'
const OFFLINE_PATH = '/offline'
const CACHE = CACHE_PREFIX + VERSION
const PRECACHE = [OFFLINE_PATH, '/favicon.svg']
const SAVE_APP_FILES = VERSION !== 'dev'

self.addEventListener('install', (event) => {
     event.waitUntil(
          caches
               .open(CACHE)
               // A fresh copy, not the browser's HTTP cache
               .then((cache) =>
                    cache.addAll(PRECACHE.map((path) => new Request(path, { cache: 'reload' }))),
               )
               .then(() => self.skipWaiting()),
     )
})

self.addEventListener('activate', (event) => {
     event.waitUntil(
          (async () => {
               const names = await caches.keys()
               await Promise.all(
                    names
                         .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE)
                         .map((name) => caches.delete(name)),
               )
               // Starts the page's request while the worker wakes up (faster first load)
               if (self.registration.navigationPreload)
                    await self.registration.navigationPreload.enable()
               await self.clients.claim()
          })(),
     )
})

self.addEventListener('fetch', (event) => {
     const request = event.request
     if (request.method !== 'GET') return
     const url = new URL(request.url)
     if (url.origin !== self.location.origin) return

     if (request.mode === 'navigate') {
          event.respondWith(pageOrOffline(event))
          return
     }
     if (
          PRECACHE.includes(url.pathname) ||
          (SAVE_APP_FILES && url.pathname.startsWith('/_next/static/'))
     ) {
          event.respondWith(savedOrFetch(request))
     }
     // Anything else: not handled here, the browser asks the server as usual
})

/** Pages: always from the server; the offline page only when the server can't be reached */
async function pageOrOffline(event) {
     try {
          const preloaded = await event.preloadResponse
          if (preloaded) return preloaded
          return await fetch(event.request)
     } catch {
          const offline = await caches.match(OFFLINE_PATH, { cacheName: CACHE })
          return offline || Response.error()
     }
}

/** App files: the saved copy, else the server's (then saved for next time) */
async function savedOrFetch(request) {
     const cache = await caches.open(CACHE)
     const saved = await cache.match(request)
     if (saved) return saved
     const response = await fetch(request)
     if (response.ok && response.type === 'basic') {
          cache.put(request, response.clone()).catch(() => {})
     }
     return response
}
