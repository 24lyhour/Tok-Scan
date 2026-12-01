/**
 * Module 1, step 1: a guest scans a table's QR code → the restaurant's menu for that table,
 * in the guest's language. An old code gets a friendly message; an unknown restaurant a 404.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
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
     const detail = page.getByRole('region', { name: /^ORD-/ })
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
