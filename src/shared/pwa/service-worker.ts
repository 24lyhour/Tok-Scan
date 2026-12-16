/**
 * The service worker (public/sw.js): the offline page, and the app's saved files.
 *
 * The version is the build's id (next.config.ts: the commit on Vercel, else the build time):
 * each deploy registers a new address (/sw.js?v=<id>), so the browser installs the new worker
 * and throws away the old deploy's saved files. 'dev' (local development): the worker never
 * saves app files, only the offline page.
 */
export const SERVICE_WORKER_PATH = '/sw.js'

/**
 * The page the worker shows when there is no internet (src/app/offline/route.ts).
 * public/sw.js can't import this: it has its own copy, checked by offline-page.test.ts.
 */
export const OFFLINE_PATH = '/offline'

/** The worker's saved files: one browser cache per version, named `tok-scan-<version>` */
export const SERVICE_WORKER_CACHE_PREFIX = 'tok-scan-'

/** Browser storage key: '1' turns the worker on in local development (to test it) */
export const SERVICE_WORKER_DEV_KEY = 'tok-sw'

type Env = Record<string, string | undefined>

export function serviceWorkerVersion(
     // Read as written: Next puts the build's value in at build time (next.config.ts `env`)
     buildId: string | undefined = process.env.TOK_BUILD_ID,
     nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
     const id =
          nodeEnv === 'production'
               ? buildId
                      ?.trim()
                      .slice(0, 40)
                      .replace(/[^\w-]/g, '')
               : ''
     return id || 'dev'
}

/** Off with SERVICE_WORKER=off (a kill switch: the next visit removes the installed worker) */
export function serviceWorkerEnabled(env: Env = process.env): boolean {
     return env.SERVICE_WORKER?.trim().toLowerCase() !== 'off'
}

export function serviceWorkerUrl(version: string): string {
     return `${SERVICE_WORKER_PATH}?v=${encodeURIComponent(version)}`
}
