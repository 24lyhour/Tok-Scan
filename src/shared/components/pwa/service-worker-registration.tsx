'use client'

import { useEffect } from 'react'

import {
     SERVICE_WORKER_CACHE_PREFIX,
     SERVICE_WORKER_DEV_KEY,
     SERVICE_WORKER_PATH,
     serviceWorkerUrl,
} from '@/shared/pwa/service-worker'

/**
 * Installs the service worker (public/sw.js): the offline page and the app's saved files.
 *
 * Production only; in local development set localStorage 'tok-sw' = '1' to test it.
 * `enabled` false (SERVICE_WORKER=off) removes a worker that is already installed, and its
 * saved files. (Payload's own pages, /admin/collections/…, don't have this component: staff
 * there get it removed on their next visit to any tok-scan page.)
 */
export function ServiceWorkerRegistration({
     version,
     enabled,
}: {
     version: string
     enabled: boolean
}) {
     useEffect(() => {
          if (!('serviceWorker' in navigator)) return
          const container = navigator.serviceWorker
          const devTest = readDevFlag()
          const wanted = enabled && (process.env.NODE_ENV === 'production' || devTest)
          if (!wanted) {
               removeWorker()
               return
          }
          const register = () => {
               container.register(serviceWorkerUrl(version), { scope: '/' }).catch(() => {})
          }
          // After the page has loaded: the worker never slows down the first screen
          if (document.readyState === 'complete') register()
          else {
               window.addEventListener('load', register, { once: true })
               return () => window.removeEventListener('load', register)
          }
     }, [version, enabled])
     return null
}

/** Turned off: unregister our worker and delete its saved files (the offline page, app files) */
function removeWorker() {
     navigator.serviceWorker
          .getRegistrations()
          .then((all) =>
               // Only our own worker; nothing else is ever registered on this site
               all
                    .filter((r) => isOurs(r.active ?? r.waiting ?? r.installing))
                    .forEach((r) => r.unregister()),
          )
          .catch(() => {})
     if ('caches' in window) {
          caches
               .keys()
               .then((names) =>
                    names
                         .filter((name) => name.startsWith(SERVICE_WORKER_CACHE_PREFIX))
                         .forEach((name) => caches.delete(name)),
               )
               .catch(() => {})
     }
}

function isOurs(worker: ServiceWorker | null): boolean {
     return !!worker && new URL(worker.scriptURL).pathname === SERVICE_WORKER_PATH
}

function readDevFlag(): boolean {
     try {
          return localStorage.getItem(SERVICE_WORKER_DEV_KEY) === '1'
     } catch {
          return false
     }
}
