/**
 * Level 1 offline (public/sw.js): the "You're offline" bar on an open page, the offline page in
 * the visitor's language when a page is opened with no internet, and the way back.
 * The worker only runs in production; localStorage 'tok-sw' = '1' turns it on in development.
 */
import { expect, type Page, test } from '@playwright/test'

async function installWorker(page: Page) {
     await page.goto('/login')
     await page.evaluate(() => localStorage.setItem('tok-sw', '1'))
     await page.reload()
     // Installed, controlling this page, and the offline page saved
     await page.waitForFunction(
          async () => !!navigator.serviceWorker.controller && !!(await caches.match('/offline')),
          undefined,
          { timeout: 60_000 },
     )
}

test.afterEach(async ({ page, context }) => {
     await context.setOffline(false)
     await page.evaluate(async () => {
          localStorage.removeItem('tok-sw')
          for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister()
          for (const name of await caches.keys()) await caches.delete(name)
     })
})

test('offline: bar on an open page, offline page in every language, back when online', async ({
     page,
     context,
}) => {
     await installWorker(page)

     // The internet drops on an open page → the bar; it comes back → "Back online"
     await context.setOffline(true)
     const bar = page.getByTestId('offline-bar')
     await expect(bar).toHaveText(
          'You’re offline. Changes can’t be saved until the internet is back.',
     )
     await context.setOffline(false)
     await expect(bar).toHaveText('Back online')
     await expect(bar).toBeHidden({ timeout: 10_000 })

     // Opening a page with no internet → the offline page (English by default). Not the POS:
     // it opens offline sales instead (offline-pos.e2e.spec.ts)
     await context.setOffline(true)
     await page.goto('/orders')
     await expect(page.getByRole('heading', { name: 'You’re offline' })).toBeVisible()
     await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
     await expect(page.locator('html')).toHaveAttribute('lang', 'en')

     // The language the visitor chose (cookie) → Khmer, then Chinese
     const host = new URL(page.url()).hostname
     await context.addCookies([{ name: 'tok-locale', value: 'km', domain: host, path: '/' }])
     await page.getByRole('button', { name: 'Try again' }).click()
     await expect(page.getByRole('heading', { name: 'គ្មានអ៊ីនធឺណិត' })).toBeVisible()
     await expect(page.locator('html')).toHaveAttribute('lang', 'km')
     await context.addCookies([{ name: 'tok-locale', value: 'zh', domain: host, path: '/' }])
     await page.reload()
     await expect(page.getByRole('heading', { name: '您已离线' })).toBeVisible()
     // The address's language wins over the cookie, like the app (/km/… → Khmer). Its own tab:
     // navigating this one while its offline page still settles can race back to /orders
     const khmerTab = await context.newPage()
     await khmerTab.goto('/km/digital-menu-cambodia')
     await expect(khmerTab.getByRole('heading', { name: 'គ្មានអ៊ីនធឺណិត' })).toBeVisible()
     await khmerTab.close()

     // The internet is back → the page opens again by itself (/orders → log in: not signed in)
     await context.addCookies([{ name: 'tok-locale', value: 'en', domain: host, path: '/' }])
     await context.setOffline(false)
     await expect(page).toHaveURL(/\/login/, { timeout: 20_000 })
     await expect(page.getByRole('heading', { name: 'You’re offline' })).toHaveCount(0)
})
