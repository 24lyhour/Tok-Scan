import { test } from '@playwright/test'

import { apiLogin } from '../helpers/api-login'
import { testOwner } from '../helpers/test-owner'

test('debug offline', async ({ page, context }) => {
     test.setTimeout(180_000)
     const logs: string[] = []
     page.on('console', (m) => logs.push(`console.${m.type()}: ${m.text().slice(0, 200)}`))
     page.on('pageerror', (e) => logs.push(`pageerror: ${e.message.slice(0, 300)}`))
     page.on('requestfailed', (r) => logs.push(`failed: ${r.url().slice(0, 160)}`))
     await apiLogin(page, testOwner)
     await page.goto('/pos')
     await page.evaluate(() => localStorage.setItem('tok-sw', '1'))
     await page.reload()
     await page.waitForFunction(
          async () => !!navigator.serviceWorker.controller && !!(await caches.match('/pos-offline')),
          undefined,
          { timeout: 90_000 },
     )
     const keys = await page.evaluate(async () => {
          const c = await caches.open((await caches.keys())[0]!)
          return (await c.keys()).map((r) => r.url)
     })
     console.log('CACHED', keys.length, keys.slice(0, 8).join('\n'))
     console.log('SNAP', await page.evaluate(() => !!localStorage.getItem('tok-scan:offline:snapshot')))
     console.log('RESP', await page.evaluate(async () => { const r = await caches.match('/pos-offline'); return r ? [r.status, r.redirected, r.type, r.url, (await r.text()).length].join(' ') : 'none' }))
     console.log('SW', await page.evaluate(async () => { const r = await fetch('/sw.js?v=dev'); return (await r.text()).includes('OFFLINE_POS_PATH') }))
     await page.goto('/pos-offline')
     await page.waitForTimeout(4000)
     console.log('ONLINE BODY', (await page.locator('body').innerText()).slice(0, 200).replace(/\n/g, ' / '))
     await page.goto('/pos')
     const sw0 = context.serviceWorkers()[0]!
     console.log('PRE', await sw0.evaluate(async () => {
          // @ts-expect-error worker globals
          const html = await (await caches.match(OFFLINE_POS_PATH, { cacheName: CACHE })).text()
          // @ts-expect-error worker globals
          const files = [...filesIn(html)] as string[]
          // @ts-expect-error worker globals
          const c = await caches.open(CACHE)
          const keys = new Set((await c.keys()).map((r) => r.url))
          const missing = files.filter((f) => !keys.has(f))
          const out = ['files=' + files.length, 'missing=' + missing.length]
          for (const f of missing.slice(0, 3)) {
               try {
                    const r = await fetch(new Request(f, { cache: 'reload' }))
                    out.push(f.slice(-40) + ' ' + r.status + ' ' + r.type)
                    await c.put(f, r)
                    out.push('put ok')
               } catch (e) { out.push(f.slice(-40) + ' ERR ' + String(e)) }
          }
          return out.join(' | ')
     }))
     await context.setOffline(true)
     const sw = context.serviceWorkers()[0]
     console.log('SWS', context.serviceWorkers().length)
     if (sw) console.log('INSW', await sw.evaluate(async () => {
          const out: string[] = []
          // @ts-expect-error worker globals
          out.push('cache=' + CACHE)
          // @ts-expect-error worker globals
          const r = await caches.match(OFFLINE_POS_PATH, { cacheName: CACHE })
          out.push('match=' + (r ? r.status : 'none'))
          const u = '/_next/static/chunks/%5Broot-of-the-server%5D__10gfy2e-g7rla._.css'
          // @ts-expect-error worker globals
          const a = await caches.match(u, { cacheName: CACHE })
          // @ts-expect-error worker globals
          const b = await caches.match(u, { cacheName: CACHE, ignoreVary: true })
          out.push('css=' + (a ? a.status : 'none') + ' ignoreVary=' + (b ? b.status + ' vary:' + b.headers.get('vary') : 'none'))
          const c = await caches.open('tok-scan-dev')
          const keys = (await c.keys()).map((r) => r.url)
          out.push('keys=' + keys.length)
          out.push('has1pyx=' + keys.filter((k) => k.includes('1pyx')).join(','))
          out.push('hmr=' + keys.filter((k) => k.includes('hmr-client')).join(','))
          // @ts-expect-error worker globals
          const html = await (await caches.match(OFFLINE_POS_PATH, { cacheName: CACHE })).text()
          out.push('html1pyx=' + (html.match(/.{30}1pyx3a47pvkn4.{10}/)?.[0] ?? 'none'))
          out.push('htmlhmr=' + (html.match(/hmr-client_ts_[a-z0-9_-]+/g) ?? []).join(','))
          return out.join(' | ')
     }))
     logs.length = 0
     await page.goto('/pos').catch((e) => console.log('GOTO POS', String(e).slice(0, 100)))
     console.log('BODY1', (await page.locator('body').innerText().catch(() => '')).slice(0, 200))
     await page.goto('/pos-offline')
     await page.waitForTimeout(5000)
     console.log('BODY', (await page.locator('body').innerText()).slice(0, 300).replace(/\n/g, ' / '))
     console.log('KIDS', await page.evaluate(() => [...document.body.children].filter((e) => e.tagName !== 'SCRIPT').map((e) => `${e.tagName}.${String(e.className).slice(0, 60)} display=${getComputedStyle(e).display} vis=${getComputedStyle(e).visibility} op=${getComputedStyle(e).opacity} text=${(e.textContent ?? '').slice(0, 80)}`).join(' || ')))
     console.log('STATE', await page.evaluate(() => JSON.stringify({ next: typeof (window as any).next, nextf: Array.isArray((window as any).__next_f), ready: document.readyState, html: document.body.innerHTML.length, online: navigator.onLine, scripts: document.scripts.length })))
     console.log(logs.filter((l) => !l.includes('WebSocket')).slice(0, 40).join('\n'))
     await context.setOffline(false)
     await page.evaluate(async () => {
          localStorage.removeItem('tok-sw')
          for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister()
          for (const name of await caches.keys()) await caches.delete(name)
     })
})
