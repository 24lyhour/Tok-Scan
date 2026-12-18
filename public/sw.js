/**
 * tok-scan service worker — "Level 1" offline (src/shared/pwa/service-worker.ts registers it).
 *
 * - No internet when opening a page → the offline page (/offline), in the visitor's language.
 *   Pages themselves are never saved: staff always see live orders, tables and money.
 * - The app's files (/_next/static: JavaScript, CSS, fonts) are saved on first use, so screens
 *   open faster. Their names change with every build, so a saved file is never out of date.
 * - The POS with no internet (/pos-offline: new sales and tables paid in cash, saved on the
 *   device) is saved with every file it needs, so the POS (/pos…) opens it when the server can't
 *   be reached.
 *   In development its files are kept too (only for this: taken from the server while it answers).
 * - Everything else (data, server actions, /api, payments) goes to the server as usual.
 *
 * Version: /sw.js?v=<build id>. A deploy registers a new address → this file installs again and
 * deletes the old deploy's saved files. 'dev' (local): only the offline page is saved.
 */
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev'
// These two must match src/shared/pwa/service-worker.ts (checked by offline-page.test.ts)
const CACHE_PREFIX = 'tok-scan-'
const OFFLINE_PATH = '/offline'
const OFFLINE_POS_PATH = '/pos-offline'
const CACHE = CACHE_PREFIX + VERSION
const PRECACHE = [OFFLINE_PATH, '/favicon.svg']
const SAVE_APP_FILES = VERSION !== 'dev'

self.addEventListener('install', (event) => {
     event.waitUntil(
          caches
               .open(CACHE)
               // A fresh copy, not the browser's HTTP cache
               .then((cache) =>
                    cache
                         .addAll(PRECACHE.map((path) => new Request(path, { cache: 'reload' })))
                         // Best effort: the offline POS never stops the worker installing
                         .then(() => saveOfflinePos(cache).catch(() => {})),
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
     } else if (url.pathname.startsWith('/_next/static/')) {
          // Development: the server's files (they change with each edit), the saved ones offline
          event.respondWith(fetchOrSaved(request))
     }
     // Anything else: not handled here, the browser asks the server as usual
})

/** Development: the offline POS is being saved again now (one save at a time) */
let devSaving = false

/**
 * Development only: the saved offline POS is renewed each time a POS page opens online — the
 * dev server's files change with every edit, and the worker's address ('dev') never does, so a
 * copy saved once at install goes stale and shows a blank page offline (fixed 2026-12-18). A
 * deploy installs the worker again, so production never needs this.
 */
function renewOfflinePosInDev(event, path) {
     if (SAVE_APP_FILES || !(path === '/pos' || path.startsWith('/pos/'))) return
     // Every time (not once a minute): an edit right before going offline must be in the copy
     if (devSaving) return
     devSaving = true
     event.waitUntil(
          caches
               .open(CACHE)
               .then((cache) => saveOfflinePos(cache))
               .catch(() => {})
               .finally(() => {
                    devSaving = false
               }),
     )
}

/** Pages: always from the server; the offline page only when the server can't be reached */
async function pageOrOffline(event) {
     try {
          const preloaded = await event.preloadResponse
          const response = preloaded || (await fetch(event.request))
          renewOfflinePosInDev(event, new URL(event.request.url).pathname)
          return response
     } catch {
          // The POS (or the offline POS itself): sell offline; anything else: the offline page
          const path = new URL(event.request.url).pathname
          const pos = path === '/pos' || path.startsWith('/pos/') || path === OFFLINE_POS_PATH
          const saved = pos && (await caches.match(OFFLINE_POS_PATH, { cacheName: CACHE }))
          if (saved) return saved
          const offline = await caches.match(OFFLINE_PATH, { cacheName: CACHE })
          return offline || Response.error()
     }
}

/** At most this many app files are saved for the offline POS (a safety limit) */
const OFFLINE_POS_FILES_MAX = 400

/**
 * Saves the offline POS page and every file it loads — the scripts and styles its page names, the
 * fonts its styles name, and the parts its scripts load later — so it opens with no internet
 */
async function saveOfflinePos(cache) {
     const page = await fetch(new Request(OFFLINE_POS_PATH, { cache: 'reload' }))
     if (!page.ok) return
     const html = await page.clone().text()
     await cache.put(OFFLINE_POS_PATH, page)
     const seen = new Set()
     // The page's files, then the files those name (a few rounds: a script loading another)
     let next = filesIn(html, self.location.href)
     for (let round = 0; round < 3 && next.size > 0; round++) {
          const found = new Set()
          // Each file on its own: one that fails doesn't stop the others
          await Promise.allSettled(
               [...next].map(async (file) => {
                    if (seen.has(file) || seen.size >= OFFLINE_POS_FILES_MAX) return
                    seen.add(file)
                    const response = await fetch(new Request(file, { cache: 'reload' }))
                    if (!response.ok) return
                    if (/\.(?:css|js)$/.test(new URL(file).pathname)) {
                         for (const more of filesIn(await response.clone().text(), file)) {
                              if (!seen.has(more)) found.add(more)
                         }
                    }
                    await cache.put(file, response)
               }),
          )
          next = found
     }
}

/**
 * The app files (/_next/static/…) a page, style sheet or script names, as full addresses: written
 * whole ("/_next/static/immutable/chunks/a.js" — Vercel adds immutable/), from the app's root
 * ("static/chunks/a.js"), or next to the file naming it (a style's "../media/font.woff2")
 */
function filesIn(text, base) {
     const files = new Set()
     const pattern =
          /(?:(?<![\w.:-])\/_next\/static\/|(?<![\w/.])static\/(?:immutable\/)?(?:chunks|css|media)\/|\.\.\/media\/)[^"'`\\\s)<>,]+/g
     for (const [found] of text.matchAll(pattern)) {
          const path = found.startsWith('static/') ? '/_next/' + found : found
          let url
          try {
               url = new URL(path, base)
          } catch {
               continue
          }
          if (url.origin !== self.location.origin || !url.pathname.startsWith('/_next/static/')) {
               continue
          }
          if (url.pathname.endsWith('/')) continue
          // The page writes some names with [ ] as is, others as %5B %5D: the browser asks for both
          const href = url.origin + url.pathname
          files.add(href.replace(/%5B/gi, '[').replace(/%5D/gi, ']'))
          files.add(href.replace(/\[/g, '%5B').replace(/\]/g, '%5D'))
     }
     return files
}

/** Development: the server's copy while it answers (kept for later), else the saved one */
async function fetchOrSaved(request) {
     try {
          const response = await fetch(request)
          if (response.ok && response.type === 'basic') {
               const copy = response.clone()
               caches
                    .open(CACHE)
                    .then((cache) => cache.put(request, copy))
                    .catch(() => {})
          }
          return response
     } catch {
          // The page's requests can carry headers the saved copy's didn't (Vary): same file
          const saved = await caches.match(request, { cacheName: CACHE, ignoreVary: true })
          return saved || Response.error()
     }
}

/** App files: the saved copy, else the server's (then saved for next time) */
async function savedOrFetch(request) {
     const cache = await caches.open(CACHE)
     const saved = await cache.match(request, { ignoreVary: true })
     if (saved) return saved
     const response = await fetch(request)
     if (response.ok && response.type === 'basic') {
          cache.put(request, response.clone()).catch(() => {})
     }
     return response
}
