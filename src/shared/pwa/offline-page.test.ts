import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { getNamespace } from '@/i18n/messages'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { localeCodes, type Locale } from '@/shared/i18n/locales'

import { offlinePageHtml, type OfflineCopy } from './offline-page'
import {
     OFFLINE_PATH,
     SERVICE_WORKER_CACHE_PREFIX,
     SERVICE_WORKER_PATH,
     serviceWorkerEnabled,
     serviceWorkerUrl,
     serviceWorkerVersion,
} from './service-worker'

const copy = Object.fromEntries(
     localeCodes.map((locale) => [locale, getNamespace(locale, 'common').offline]),
) as Record<Locale, OfflineCopy>

describe('offlinePageHtml', () => {
     it('is one self-contained page in English, with every language inside for the script', () => {
          const html = offlinePageHtml(copy)
          expect(html.startsWith('<!doctype html>')).toBe(true)
          expect(html).toContain('<html lang="en">')
          expect(html).toContain(`<h1 data-text="title">You’re offline</h1>`)
          expect(html).toContain(copy.km.body)
          expect(html).toContain(copy.zh.retry)
          expect(html).toContain('"cookie":"tok-locale"')
          expect(html).toContain('"fallback":"en"')
          expect(html).toContain(`"offlinePath":"${OFFLINE_PATH}"`)
          // The app's language order: the address, then the cookie (not the browser's language)
          expect(html).not.toContain('navigator.language')
          // Nothing to download but the logo: no stylesheet, script file or web font
          expect(html).not.toMatch(/<link rel="stylesheet"|<script src=|fonts\.googleapis/)
     })

     it('escapes text in the HTML and inside the script', () => {
          const evil = {
               ...copy.en,
               title: '<b>"x"</b>',
               body: '</script><script>alert(1)</script>',
          }
          const html = offlinePageHtml({ ...copy, en: evil })
          expect(html).toContain('&lt;b&gt;&quot;x&quot;&lt;/b&gt;')
          expect(html).not.toContain('</script><script>alert(1)')
          expect(html).toContain('\\u003c/script>')
     })
})

describe('service worker settings', () => {
     it('versions the worker by the build, and only in production', () => {
          expect(serviceWorkerVersion('abc123', 'production')).toBe('abc123')
          expect(serviceWorkerVersion('build-m9x2k', 'production')).toBe('build-m9x2k')
          expect(serviceWorkerVersion(' a/b?c ', 'production')).toBe('abc')
          expect(serviceWorkerVersion(undefined, 'production')).toBe('dev')
          expect(serviceWorkerVersion('abc123', 'development')).toBe('dev')
          expect(serviceWorkerUrl('abc123')).toBe('/sw.js?v=abc123')
     })

     it('turns off only with SERVICE_WORKER=off', () => {
          expect(serviceWorkerEnabled({})).toBe(true)
          expect(serviceWorkerEnabled({ SERVICE_WORKER: ' OFF ' })).toBe(false)
     })

     it('public/sw.js and the offline route use the same names as service-worker.ts', () => {
          const root = path.resolve(__dirname, '../../..')
          const worker = fs.readFileSync(path.join(root, 'public', SERVICE_WORKER_PATH), 'utf8')
          expect(worker).toContain(`const OFFLINE_PATH = '${OFFLINE_PATH}'`)
          expect(worker).toContain(`const CACHE_PREFIX = '${SERVICE_WORKER_CACHE_PREFIX}'`)
          expect(fs.existsSync(path.join(root, 'src/app', OFFLINE_PATH, 'route.ts'))).toBe(true)
          // The POS with no internet: the same address as the app's route
          expect(worker).toContain(`const OFFLINE_POS_PATH = '${APP_ROUTES.posOffline}'`)
     })
})
