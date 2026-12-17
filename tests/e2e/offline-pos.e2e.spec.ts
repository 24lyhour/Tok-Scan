/**
 * Offline sales (decided 2026-12-16): the POS keeps a copy of the menu, the tables and their bills
 * on the device; with no internet, /pos opens the offline register — a new sale, paid in cash,
 * prints its kitchen ticket and receipt and waits on the device. Back online, the POS sends it:
 * one order (served, at the time it was sold) and one paid invoice with the cash in the drawer —
 * sent twice, still once. At a table, each round prints its kitchen ticket and Charge its
 * receipt; back online the rounds land on the table's visit and the bill is paid — unless it
 * changed online meanwhile (a guest's phone ordered): then the POS says so.
 * The service worker only runs in production; localStorage 'tok-sw' = '1' turns it on here.
 *
 * Needs a production build: on the dev server (`yarn dev`) a page opened with no internet never
 * finishes rendering (its live-reload connection), so these tests are skipped there. Run:
 *   yarn build && yarn start -p 3100
 *   E2E_BASE_URL=http://localhost:3100 yarn test:e2e tests/e2e/offline-pos.e2e.spec.ts
 */
import config from '@payload-config'
import { type APIRequestContext, expect, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { guestOrders, openCashDrawer } from '../helpers/billing'
import {
     createTestRestaurant,
     resetTestOwner,
     testOwner,
     testRestaurant,
} from '../helpers/test-owner'

let orgId = 0
/** The tables' ids by label */
const tableIds: Record<string, number> = {}

/** The device's offline store (IndexedDB 'tok-scan-offline'): every record of one table */
async function readStore(page: Page, store: 'kv' | 'sales'): Promise<unknown[]> {
     return page.evaluate(
          (name) =>
               new Promise<unknown[]>((resolve) => {
                    const open = indexedDB.open('tok-scan-offline')
                    open.onerror = () => resolve([])
                    open.onsuccess = () => {
                         const db = open.result
                         if (!db.objectStoreNames.contains(name)) return resolve([])
                         const all = db.transaction(name).objectStore(name).getAll()
                         all.onsuccess = () => resolve(all.result)
                         all.onerror = () => resolve([])
                    }
               }),
          store,
     )
}

/** Puts sales back in the device's store (as if never sent) */
async function putSales(page: Page, sales: unknown[]) {
     await page.evaluate(
          (records) =>
               new Promise<void>((resolve, reject) => {
                    const open = indexedDB.open('tok-scan-offline')
                    open.onsuccess = () => {
                         const tx = open.result.transaction('sales', 'readwrite')
                         for (const r of records) tx.objectStore('sales').put(r)
                         tx.oncomplete = () => resolve()
                         tx.onerror = () => reject(tx.error)
                    }
               }),
          sales,
     )
}

/** Printing is counted, not opened */
async function countPrints(page: Page) {
     await page.addInitScript(() => {
          ;(window as unknown as { printed: number }).printed = 0
          window.print = () => {
               ;(window as unknown as { printed: number }).printed++
          }
     })
}
const printed = (page: Page) =>
     page.evaluate(() => (window as unknown as { printed: number }).printed)

/**
 * The POS online with the service worker on: waits until the worker saved the offline register
 * and the POS saved this device's copy (with a bill open on each of `open`, the tables' labels)
 */
async function readyOffline(page: Page, open: string[] = []) {
     await page.goto('/pos')
     await page.evaluate(() => localStorage.setItem('tok-sw', '1'))
     await page.reload()
     await page.waitForFunction(
          async (labels) =>
               !!navigator.serviceWorker.controller &&
               !!(await caches.match('/pos-offline')) &&
               (await new Promise<boolean>((resolve) => {
                    const open = indexedDB.open('tok-scan-offline')
                    open.onerror = () => resolve(false)
                    open.onsuccess = () => {
                         const db = open.result
                         if (!db.objectStoreNames.contains('kv')) return resolve(false)
                         const get = db.transaction('kv').objectStore('kv').get('snapshot')
                         get.onsuccess = () => {
                              const saved = get.result as
                                   { tables?: { label: string; open: unknown }[] } | undefined
                              resolve(
                                   !!saved &&
                                        labels.every((label) =>
                                             saved.tables?.some((t) => t.label === label && t.open),
                                        ),
                              )
                         }
                         get.onerror = () => resolve(false)
                    }
               })),
          open,
          { timeout: 90_000 },
     )
}

/** The dev server's pages load its live-reload client; a production build's don't */
async function isDevServer(request: APIRequestContext): Promise<boolean> {
     const html = await (await request.get('/pos-offline')).text()
     return html.includes('hmr-client')
}

test.beforeEach(async ({ request }) => {
     test.skip(
          await isDevServer(request),
          'Offline POS needs a production build: yarn build && yarn start -p 3100, then E2E_BASE_URL=http://localhost:3100',
     )
     await resetTestOwner()
     orgId = await createTestRestaurant()
     const payload = await getPayload({ config })
     const t01 = (
          await payload.find({
               collection: 'tables',
               where: { tenant: { equals: orgId } },
               depth: 0,
               overrideAccess: true,
          })
     ).docs[0]!
     tableIds.T01 = t01.id
     for (const n of [2, 3]) {
          const table = await payload.create({
               collection: 'tables',
               data: {
                    tenant: orgId,
                    outlet: Number(t01.outlet),
                    number: n,
                    label: `T0${n}`,
                    qrKey: `e2ekey0${n}`,
               },
               overrideAccess: true,
          })
          tableIds[`T0${n}`] = table.id
     }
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
     // Only a page from the app can reach its storage (not about:blank or an error page)
     if (!page.url().startsWith('http')) return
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
     await countPrints(page)
     await apiLogin(page, testOwner)
     await openCashDrawer(page, '50')

     // The POS online: it saves the menu on this device; the worker saves the offline register
     await readyOffline(page)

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
     await expect.poll(() => printed(page)).toBe(1)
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
     const waiting = await readStore(page, 'sales')
     expect(waiting).toHaveLength(1)

     // Back online: the register says so; the POS sends the sale
     await context.setOffline(false)
     await expect(page.getByText('The internet is back.')).toBeVisible()
     await page.getByRole('link', { name: 'Open the POS' }).click()
     await expect(page.getByText('1 offline sale sent')).toBeVisible({ timeout: 30_000 })
     await expect(page.getByTestId('offline-keeper')).toHaveCount(0)

     // Sent again (a second tab, a retry): nothing new is saved
     expect(await readStore(page, 'sales')).toHaveLength(0)
     await putSales(page, waiting)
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

test('offline tables: rounds print kitchen tickets, Charge prints the receipt, sent when back online', async ({
     page,
     context,
     browser,
}) => {
     test.setTimeout(240_000)
     await countPrints(page)
     await apiLogin(page, testOwner)
     await openCashDrawer(page, '100')

     // Online: T01 and T03 each order a Fish Amok from the POS (in the kitchen: $11.55 each)
     for (const label of ['T01', 'T03']) {
          await page.goto(`/pos?table=${tableIds[label]}`)
          await page.waitForLoadState('networkidle')
          await page.getByRole('button', { name: 'Add Fish Amok' }).click()
          await page
               .getByRole('region', { name: `Table ${label}`, exact: true })
               .getByRole('button', { name: 'Send to kitchen' })
               .click()
          await expect(
               page.getByText(new RegExp(`^Order #\\d{4} sent · Table ${label}$`)),
          ).toBeVisible()
     }
     // This device keeps the tables and their bills
     await readyOffline(page, ['T01', 'T03'])

     // The internet drops: the offline register lists the tables
     await context.setOffline(true)
     await page.getByTestId('offline-keeper').getByRole('link', { name: 'Sell offline' }).click()
     await expect(page.getByRole('heading', { name: 'Offline sales' })).toBeVisible({
          timeout: 30_000,
     })
     const strip = page.getByRole('navigation', { name: 'Tables' })
     await expect(strip.getByRole('button', { name: /Table T01\s*\$11\.55/ })).toBeVisible()
     await expect(strip.getByRole('button', { name: /Table T02\s*Free/ })).toBeVisible()

     // T01: its bill from before; one more Fish Amok → its kitchen ticket prints
     await strip.getByRole('button', { name: /Table T01/ }).click()
     const t01 = page.getByRole('region', { name: 'Table T01', exact: true })
     await expect(t01).toContainText('Ordered before the internet went')
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await t01.getByRole('button', { name: 'Send to kitchen' }).click()
     await expect(page.getByText('Sent · Table T01. The kitchen ticket is printing.')).toBeVisible()
     await expect.poll(() => printed(page)).toBe(1)
     const print = page.getByTestId('offline-print')
     await expect(print).toContainText('Kitchen ticket')
     await expect(print).toContainText('Table T01')
     await expect(print).not.toContainText('Offline receipt.')

     // Charge T01: both dishes, $20 + 5 % + VAT = $23.10 — its receipt prints
     await t01.getByRole('button', { name: 'Charge $23.10' }).click()
     const pay = page.getByRole('dialog', { name: 'Take cash · Table T01' })
     await pay.getByRole('textbox', { name: 'Received (USD)' }).fill('30')
     await pay.getByRole('button', { name: 'Confirm cash · $23.10' }).click()
     const paid = page.getByRole('dialog', { name: 'Paid · offline' })
     await expect(paid).toContainText('Give back $6.90')
     await expect.poll(() => printed(page)).toBe(2)
     await expect(print).toContainText('Offline receipt.')
     await expect(print).not.toContainText('Kitchen ticket')
     await paid.getByRole('button', { name: 'Next sale' }).click()
     // T01 is free again
     await expect(strip.getByRole('button', { name: /Table T01\s*Free/ })).toBeVisible()

     // T02: guests sit down offline, one round, not paid yet
     await strip.getByRole('button', { name: /Table T02/ }).click()
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page
          .getByRole('region', { name: 'Table T02', exact: true })
          .getByRole('button', { name: 'Send to kitchen' })
          .click()
     await expect.poll(() => printed(page)).toBe(3)
     await expect(strip.getByRole('button', { name: /Table T02\s*\$11\.55/ })).toBeVisible()

     // T03: paid offline as the bill showed ($11.55)…
     await strip.getByRole('button', { name: /Table T03/ }).click()
     await page
          .getByRole('region', { name: 'Table T03', exact: true })
          .getByRole('button', { name: 'Charge $11.55' })
          .click()
     const pay3 = page.getByRole('dialog', { name: 'Take cash · Table T03' })
     await pay3.getByRole('textbox', { name: 'Received (USD)' }).fill('20')
     await pay3.getByRole('button', { name: 'Confirm cash · $11.55' }).click()
     await page
          .getByRole('dialog', { name: 'Paid · offline' })
          .getByRole('button', { name: 'Next sale' })
          .click()
     await expect(page.getByTestId('offline-waiting')).toHaveText('3 offline sales waiting to send')

     // …but a guest at T03 ordered more on their phone meanwhile (mobile data)
     const guest = await browser.newPage()
     await guestOrders(guest, `/r/${testRestaurant.slug}/t/T03?k=e2ekey03`)
     await guest.close()

     // Back online: T01 (paid) and T02 (its round) are sent; T03's bill changed — said, not paid
     await context.setOffline(false)
     await page.getByRole('link', { name: 'Open the POS' }).click()
     await expect(page.getByText('2 offline sales sent')).toBeVisible({ timeout: 30_000 })
     const changed = page.getByTestId('offline-bill-changed')
     await expect(changed).toContainText(
          'Table T03: the bill changed while offline. Take its payment on the POS ($11.55 was paid in cash).',
     )

     const payload = await getPayload({ config })
     const ordersAt = async (label: string) =>
          (
               await payload.find({
                    collection: 'orders',
                    where: { tenant: { equals: orgId }, table: { equals: tableIds[label] } },
                    sort: 'placedAt',
                    depth: 0,
                    overrideAccess: true,
               })
          ).docs
     const invoicesOf = async (ids: number[]) =>
          (
               await payload.find({
                    collection: 'invoices',
                    where: { tenant: { equals: orgId }, orders: { in: ids } },
                    depth: 0,
                    overrideAccess: true,
               })
          ).docs

     // T01: the order from before (served by the offline payment) and the offline round, one bill
     const one = await ordersAt('T01')
     expect(one.map((o) => [o.status, Boolean(o.offlineId)])).toEqual([
          ['completed', false],
          ['completed', true],
     ])
     expect(one[0]!.activity?.some((a) => a.status === 'served' && a.note === 'Offline sale')).toBe(
          true,
     )
     expect(one[0]!.session).toBe(one[1]!.session)
     const [invoice] = await invoicesOf(one.map((o) => o.id))
     expect(invoice).toMatchObject({ status: 'paid', total: 23.1 })
     const { docs: payments } = await payload.find({
          collection: 'payments',
          where: { invoice: { equals: invoice!.id } },
          depth: 0,
          overrideAccess: true,
     })
     expect(payments).toHaveLength(1)
     expect(payments[0]).toMatchObject({ method: 'cash', amount: 23.1, received: 30, change: 6.9 })
     expect(payments[0]!.drawer).not.toBeNull()

     // T02: its round, served, still to pay on the POS
     const two = await ordersAt('T02')
     expect(two.map((o) => [o.status, Boolean(o.offlineId), o.total])).toEqual([
          ['served', true, 11.55],
     ])
     expect(await invoicesOf(two.map((o) => o.id))).toHaveLength(0)

     // T03: not paid (the guest's new order is on its bill); Done takes the warning off
     const three = await ordersAt('T03')
     expect(three).toHaveLength(2)
     expect(await invoicesOf(three.map((o) => o.id))).toHaveLength(0)
     await changed.getByRole('button', { name: 'Done' }).click()
     await expect(page.getByTestId('offline-keeper')).toHaveCount(0)
})
