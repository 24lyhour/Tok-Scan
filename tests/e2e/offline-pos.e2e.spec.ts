/**
 * Offline sales (decided 2026-12-16): the POS keeps a copy of the menu on the device; with no
 * internet, /pos opens the offline register — a new sale, paid in cash, prints its kitchen ticket
 * and receipt and waits on the device. Back online, the POS sends it: one order (served, at the
 * time it was sold) and one paid invoice with the cash in the drawer — sent twice, still once.
 * The service worker only runs in production; localStorage 'tok-sw' = '1' turns it on here.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { openCashDrawer } from '../helpers/billing'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

let orgId = 0

test.beforeAll(async () => {
     await resetTestOwner()
     orgId = await createTestRestaurant()
     const payload = await getPayload({ config })
     const category = await payload.create({
          collection: 'categories',
          data: { tenant: orgId, name: { en: 'Khmer Classics' } },
          overrideAccess: true,
     })
     // Takeaway: $10 + VAT 10% = $11.00
     await payload.create({
          collection: 'products',
          data: {
               tenant: orgId,
               category: category.id,
               name: { en: 'Fish Amok' },
               price: 10,
               status: 'active',
          },
          overrideAccess: true,
     })
})

test.afterEach(async ({ page, context }) => {
     await context.setOffline(false)
     await page.evaluate(async () => {
          localStorage.removeItem('tok-sw')
          for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister()
          for (const name of await caches.keys()) await caches.delete(name)
     })
})

test('offline POS: sell for cash with no internet, print, then sent once when back online', async ({
     page,
     context,
}) => {
     test.setTimeout(180_000)
     // Printing is counted, not opened
     await page.addInitScript(() => {
          ;(window as unknown as { printed: number }).printed = 0
          window.print = () => {
               ;(window as unknown as { printed: number }).printed++
          }
     })
     await apiLogin(page, testOwner)
     await openCashDrawer(page, '50')

     // The POS online: it saves the menu on this device; the worker saves the offline register
     await page.goto('/pos')
     await page.evaluate(() => localStorage.setItem('tok-sw', '1'))
     await page.reload()
     await page.waitForFunction(
          async () =>
               !!navigator.serviceWorker.controller &&
               !!(await caches.match('/pos-offline')) &&
               !!localStorage.getItem('tok-scan:offline:snapshot'),
          undefined,
          { timeout: 90_000 },
     )

     // The internet drops on the open POS: "Sell offline"
     await context.setOffline(true)
     const keeper = page.getByTestId('offline-keeper')
     await expect(keeper).toContainText('No internet. You can keep selling')
     await keeper.getByRole('link', { name: 'Sell offline' }).click()

     // The offline register, from this device's copy
     await expect(page.getByRole('heading', { name: 'Offline sales' })).toBeVisible({
          timeout: 30_000,
     })
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByLabel('Name or number (optional)').fill('Dara')
     await page.getByRole('button', { name: 'Send & charge' }).click()
     const pay = page.getByRole('dialog', { name: 'Take cash · Takeaway' })
     await expect(pay).toContainText('$11.00')
     // Cash only (KHQR needs the internet)
     await expect(pay.getByRole('radio', { name: 'KHQR' })).toHaveCount(0)
     await pay.getByRole('textbox', { name: 'Received (USD)' }).fill('20')
     await expect(pay).toContainText('$9.00')
     await pay.getByRole('button', { name: 'Confirm cash · $11.00' }).click()

     // Paid offline: the change, the temporary receipt number; kitchen ticket + receipt printed
     const paid = page.getByRole('dialog', { name: 'Paid · offline' })
     await expect(paid).toContainText('Give back $9.00')
     await expect(paid).toContainText(/Saved on this device as OFF-[A-Z0-9]{1,4}-0001/)
     await expect
          .poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed))
          .toBe(1)
     const print = page.getByTestId('offline-print')
     await expect(print).toContainText('Kitchen ticket')
     await expect(print).toContainText('Takeaway · Dara')
     await expect(print).toContainText('Offline receipt.')
     await paid.getByRole('button', { name: 'Next sale' }).click()
     await expect(page.getByTestId('offline-waiting')).toHaveText('1 offline sale waiting to send')
     // Opening the POS with no internet opens the register too
     await page.goto('/pos')
     await expect(page.getByRole('heading', { name: 'Offline sales' })).toBeVisible()

     // A copy of the waiting sale, to send it twice
     const waiting = await page.evaluate(() => localStorage.getItem('tok-scan:offline:sales'))

     // Back online: the register says so; the POS sends the sale
     await context.setOffline(false)
     await expect(page.getByText('The internet is back.')).toBeVisible()
     await page.getByRole('link', { name: 'Open the POS' }).click()
     await expect(page.getByText('1 offline sale sent')).toBeVisible({ timeout: 30_000 })
     await expect(page.getByTestId('offline-keeper')).toHaveCount(0)

     // Sent again (a second tab, a retry): nothing new is saved
     await page.evaluate((sales) => localStorage.setItem('tok-scan:offline:sales', sales!), waiting)
     await page.reload()
     await expect(page.getByText('1 offline sale sent')).toBeVisible({ timeout: 30_000 })

     const payload = await getPayload({ config })
     const { docs: orders } = await payload.find({
          collection: 'orders',
          where: { tenant: { equals: orgId }, offlineId: { exists: true } },
          depth: 0,
          overrideAccess: true,
     })
     expect(orders).toHaveLength(1)
     const order = orders[0]!
     expect(order.status).toBe('completed')
     expect(order.type).toBe('takeaway')
     expect(order.guestTag).toBe('Dara')
     expect(order.total).toBe(11)
     expect(order.activity?.[0]?.note).toBe('Offline sale')
     const { docs: invoices } = await payload.find({
          collection: 'invoices',
          where: { tenant: { equals: orgId }, orders: { contains: order.id } },
          depth: 0,
          overrideAccess: true,
     })
     expect(invoices).toHaveLength(1)
     expect(invoices[0]!.status).toBe('paid')
     const { docs: payments } = await payload.find({
          collection: 'payments',
          where: { invoice: { equals: invoices[0]!.id } },
          depth: 0,
          overrideAccess: true,
     })
     expect(payments).toHaveLength(1)
     expect(payments[0]).toMatchObject({ method: 'cash', amount: 11, received: 20, change: 9 })
     expect(payments[0]!.drawer).not.toBeNull()
})
