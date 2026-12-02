/**
 * Module 1, step 1: a guest scans a table's QR code → the restaurant's menu for that table,
 * in the guest's language. An old code gets a friendly message; an unknown restaurant a 404.
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import {
     createTestRestaurant,
     resetTestOwner,
     testOwner,
     testRestaurant,
} from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

/** The QR code link of the test restaurant's table T01 (createTestRestaurant: key e2ekey01) */
const tableUrl = `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`

test.beforeAll(async () => {
     await resetTestOwner()
     const orgId = await createTestRestaurant()
     const payload = await getPayload({ config })
     const category = await payload.create({
          collection: 'categories',
          data: { tenant: orgId, name: { en: 'Khmer Classics', km: 'ម្ហូបខ្មែរ' } },
          overrideAccess: true,
     })
     await payload.create({
          collection: 'products',
          data: {
               tenant: orgId,
               category: category.id,
               name: { en: 'Fish Amok', km: 'អាម៉ុកត្រី' },
               price: 6.5,
               status: 'active',
          },
          overrideAccess: true,
     })
})

test('scanning a table QR code opens the restaurant’s menu for that table', async ({ page }) => {
     const response = await page.goto(tableUrl)
     expect(response?.status()).toBe(200)
     await expect(page.getByText(testRestaurant.name).first()).toBeVisible()
     await expect(page.getByText('Table T01')).toBeVisible()
     await expect(page.getByText('Fish Amok')).toBeVisible()
     await expect(page.getByText('$6.50').first()).toBeVisible()
     // Private to the people at the table: never indexed
     await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)

     // The guest's language switch: Khmer names, same table
     await page
          .getByRole('navigation', { name: 'Language' })
          .getByRole('link', { name: 'ខ្មែរ' })
          .click()
     await expect(page).toHaveURL(/k=e2ekey01&lang=km/)
     await expect(page.getByText('អាម៉ុកត្រី')).toBeVisible()
     await expect(page.getByText('តុ T01')).toBeVisible()
})

test('a guest orders: + → options → cart → Send order → "Order placed!", live status', async ({
     page,
}) => {
     await page.goto(tableUrl)
     // A dish with no options goes straight into the cart
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await expect(page.getByText('Fish Amok added')).toBeVisible()
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     const bar = page.getByRole('button', { name: /View cart · 2 items/ })
     await expect(bar).toBeVisible()
     await expect(bar).toContainText('$13')

     // The cart: change the quantity, add notes, see the estimate (5% service + 10% VAT)
     await bar.click()
     const cart = page.getByRole('dialog', { name: 'Your cart · Table T01' })
     await expect(cart).toBeVisible()
     await cart.getByRole('button', { name: 'More · Fish Amok' }).click()
     await cart.getByLabel('Note for the whole order').fill('We are in a hurry')
     await expect(cart.getByText('Estimated total')).toBeVisible()
     // 3 × 6.50 = 19.50 → +0.98 service → +2.05 VAT = 22.53
     await expect(cart.getByRole('button', { name: /Send order · \$22\.53/ })).toBeVisible()

     // A reload keeps the cart (saved on the phone)
     await page.reload()
     await expect(page.getByRole('button', { name: /View cart · 3 items/ })).toBeVisible()
     await page.getByRole('button', { name: /View cart/ }).click()
     await page.getByRole('button', { name: /Send order · / }).click()
     const confirm = page.getByRole('alertdialog', { name: 'Send order to the kitchen?' })
     await confirm.getByRole('button', { name: 'Send order' }).click()

     // Order placed → the guest's orders page, waiting for the kitchen
     await expect(page).toHaveURL(/\/r\/e2e-bistro\/t\/T01\/orders\?.*placed=ORD-/)
     await expect(page.getByRole('heading', { name: 'Order placed!' })).toBeVisible()
     await expect(page.getByText('Sent — waiting for the kitchen')).toBeVisible()
     await expect(page.getByText('3×')).toBeVisible()
     await expect(page.getByText('$22.53')).toBeVisible()

     // Back on the menu: the cart is empty, "My orders" shows the order
     await page.getByRole('link', { name: 'Order more' }).click()
     await expect(page.getByRole('button', { name: /View cart/ })).toHaveCount(0)
     await expect(page.getByRole('link', { name: /My orders/ })).toBeVisible()
})

test('the restaurant works the order: marker on the floor plan, Accept → Ready → Served; the guest sees each step', async ({
     page,
     browser,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/orders')
     await page.waitForLoadState('networkidle')

     // The new order is in "New", and table T01 has a marker on the floor plan
     const card = page.getByRole('button', { name: /^#\d{4} · Table T01$/ })
     await expect(card).toBeVisible()
     await expect(page.getByRole('tab', { name: /New\s*1/ })).toBeVisible()
     await expect
          .poll(() =>
               page.evaluate(() => {
                    const { Konva } = window as unknown as {
                         Konva: {
                              stages: {
                                   find: (s: string) => { getText?: () => { text: () => string } }[]
                              }[]
                         }
                    }
                    return Konva.stages[0]?.find('Label')[0]?.getText?.()?.text()
               }),
          )
          .toMatch(/^New · \d+ min$/)

     // The detail: dishes, the whole-order note, the total
     await card.click()
     const detail = page.getByRole('dialog', { name: /^ORD-/ })
     await expect(detail.getByText('Fish Amok')).toBeVisible()
     await expect(detail.getByText('We are in a hurry')).toBeVisible()
     await expect(detail.getByText('$22.53')).toBeVisible()

     // A guest's phone, watching the order
     const guest = await browser.newPage()
     await guest.goto(`/r/${testRestaurant.slug}/t/T01/orders?k=e2ekey01`)
     await expect(guest.getByText('Sent — waiting for the kitchen')).toBeVisible()

     for (const [button, staff, guestText] of [
          ['Accept', 'Accepted', 'Accepted by the kitchen'],
          ['Start preparing', 'Preparing', 'Being prepared'],
          ['Mark ready', 'Ready', 'Ready — on its way to you'],
          ['Mark served', 'Served', 'Served'],
     ] as const) {
          await detail.getByRole('button', { name: button }).click()
          await expect(page.getByText('Order updated').first()).toBeVisible()
          await expect(detail.getByText(staff, { exact: true }).first()).toBeVisible()
          await guest.reload()
          await expect(guest.getByText(guestText, { exact: true })).toBeVisible()
     }
     // Each step is in the activity log, by the owner
     await expect(detail.getByText(/Served · /)).toBeVisible()
     await expect(detail.getByText(/New · Guest · T01/)).toBeVisible()
     // Served: cooking is over, so it can't be cancelled any more
     await expect(detail.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
     await guest.close()
})

/** The guest at T01 sends one Fish Amok (the cart is empty) */
async function guestOrdersOne(page: Page) {
     await page.goto(tableUrl)
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByRole('button', { name: /View cart · 1 item/ }).click()
     await page.getByRole('button', { name: /Send order · / }).click()
     await page
          .getByRole('alertdialog', { name: 'Send order to the kitchen?' })
          .getByRole('button', { name: 'Send order' })
          .click()
     await expect(page.getByRole('heading', { name: 'Order placed!' })).toBeVisible()
}

/** Staff pick table T01 on the floor plan (the keyboard: → picks the first table) */
async function pickT01(page: Page) {
     await page.goto('/orders')
     await page.waitForLoadState('networkidle')
     const floor = page.getByRole('application', { name: /^Floor plan of / })
     await floor.focus()
     await floor.press('ArrowRight')
     await expect(page.getByText(/^Running bill · /)).toBeVisible()
}

test('Close table: the visit ends, the next guests at the table see none of its orders', async ({
     page,
     browser,
}) => {
     await apiLogin(page, testOwner)
     await pickT01(page)
     // The served order from the test above is the whole running bill — and picking the table
     // opened the tab where its orders are
     await expect(page.getByText('Running bill · $22.53')).toBeVisible()
     await expect(page.getByRole('tab', { name: /^Served/ })).toHaveAttribute(
          'aria-selected',
          'true',
     )
     await page.getByRole('button', { name: 'Close table' }).click()
     await page
          .getByRole('alertdialog', { name: 'Close Table T01?' })
          .getByRole('button', { name: 'Close table' })
          .click()
     await expect(page.getByText('Table T01 is free again')).toBeVisible()
     await expect(page.getByText(/^Running bill · /)).toHaveCount(0)
     // Its served order is now Completed, by the owner
     await page.getByRole('tab', { name: /All today/ }).click()
     await expect(page.getByText('Completed', { exact: true })).toBeVisible()

     // The next guests: no old orders, no "My orders"
     const guest = await browser.newPage()
     await guest.goto(`/r/${testRestaurant.slug}/t/T01/orders?k=e2ekey01`)
     await expect(guest.getByText('No orders yet.')).toBeVisible()
     await expect(guest.getByText('We are in a hurry')).toHaveCount(0)
     await guest.goto(tableUrl)
     await expect(guest.getByRole('link', { name: /My orders/ })).toHaveCount(0)

     // They order: a new visit with only their order — and it can't be closed while it's waiting
     await guestOrdersOne(guest)
     await expect(guest.getByText('1×')).toBeVisible()
     await expect(guest.getByText('3×')).toHaveCount(0)
     await pickT01(page)
     await expect(page.getByRole('tab', { name: /^New/ })).toHaveAttribute('aria-selected', 'true')
     // Not allowed while it waits: the button says why (and the server refuses too)
     await expect(page.getByRole('button', { name: 'Close table' })).toHaveAttribute(
          'aria-disabled',
          'true',
     )
     await expect(
          page.getByText('Finish or cancel its waiting, cooking and ready orders first.'),
     ).toBeVisible()
     await guest.close()
})

test('a visit is never over by itself while an order is in progress — only once abandoned for 4 hours', async ({
     page,
}) => {
     const payload = await getPayload({ config })
     const { docs: open } = await payload.find({
          collection: 'table-sessions',
          where: {
               status: { not_equals: 'closed' },
               'tenant.slug': { equals: testRestaurant.slug },
          },
          overrideAccess: true,
     })
     expect(open).toHaveLength(1)
     const visit = open[0]!
     const { docs: orders } = await payload.find({
          collection: 'orders',
          where: { session: { equals: visit.id } },
          overrideAccess: true,
     })
     /** Pretend the visit and its orders are 5 hours old, untouched since (the adapter keeps the
      *  times as given; Payload's own update would set updatedAt to now) */
     const age = async (status: 'pending' | 'served') => {
          const fiveHoursAgo = new Date(Date.now() - 5 * 3600_000).toISOString()
          await payload.db.updateOne({
               collection: 'table-sessions',
               id: visit.id,
               data: { startedAt: fiveHoursAgo },
          })
          for (const o of orders) {
               await payload.db.updateOne({
                    collection: 'orders',
                    id: o.id,
                    data: { status, placedAt: fiveHoursAgo, updatedAt: fiveHoursAgo },
               })
          }
     }
     const guestPage = `/r/${testRestaurant.slug}/t/T01/orders?k=e2ekey01`

     // 5 hours, but the order is still waiting for the kitchen: the guests are still there
     await age('pending')
     await page.goto(guestPage)
     await expect(page.getByText('Sent — waiting for the kitchen')).toBeVisible()

     // 5 hours with everything served and nothing since: abandoned — new guests see nothing of it…
     await age('served')
     await page.goto(guestPage)
     await expect(page.getByText('No orders yet.')).toBeVisible()
     // …and their first order closes it (its served order → Completed) and starts their own visit
     await guestOrdersOne(page)
     const after = await payload.findByID({
          collection: 'table-sessions',
          id: visit.id,
          overrideAccess: true,
     })
     expect(after.status).toBe('closed')
     expect(after.closedAt).toBeTruthy()
     const old = await payload.findByID({
          collection: 'orders',
          id: orders[0]!.id,
          overrideAccess: true,
     })
     expect(old.status).toBe('completed')
     expect(old.activity?.at(-1)?.by).toMatch(/^Auto · /)
})

test('an old or wrong code gets a friendly message, not a 404', async ({ page }) => {
     for (const url of [
          `/r/${testRestaurant.slug}/t/T01?k=wrong-key`,
          `/r/${testRestaurant.slug}/t/T01`,
          `/r/${testRestaurant.slug}/t/T99?k=e2ekey01`,
     ]) {
          await page.goto(url)
          await expect(
               page.getByRole('heading', { name: 'This QR code doesn’t work any more' }),
          ).toBeVisible()
          await expect(page.getByText('Fish Amok')).toHaveCount(0)
     }
})

test('an unknown restaurant is a 404', async ({ page }) => {
     const response = await page.goto('/r/no-such-restaurant-xyz/t/T01?k=e2ekey01')
     expect(response?.status()).toBe(404)
})
