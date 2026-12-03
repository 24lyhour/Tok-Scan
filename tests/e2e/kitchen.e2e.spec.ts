/**
 * Kitchen display (Module 6, guide p.13). A guest orders by QR; the ticket lands in "New orders"
 * with its note in amber; Accept starts cooking at once (decided 2026-11-30), Mark ready, Served —
 * the guest's phone follows each step. Reject cancels a new order. Owner pages link to it; a cook
 * on shift lands on it after the PIN pad.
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

const tableUrl = `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`
const guestOrdersUrl = `/r/${testRestaurant.slug}/t/T01/orders?k=e2ekey01`

test.beforeAll(async () => {
     await resetTestOwner()
     const orgId = await createTestRestaurant()
     const payload = await getPayload({ config })
     const category = await payload.create({
          collection: 'categories',
          data: { tenant: orgId, name: { en: 'Khmer Classics' } },
          overrideAccess: true,
     })
     await payload.create({
          collection: 'products',
          data: {
               tenant: orgId,
               category: category.id,
               name: { en: 'Kuy Teav' },
               price: 3.5,
               status: 'active',
          },
          overrideAccess: true,
     })
})

/** A guest at T01 orders `count` × Kuy Teav, with a note for the whole order */
async function guestOrders(page: Page, count: number, note: string) {
     await page.goto(tableUrl)
     for (let i = 0; i < count; i++) {
          await page.getByRole('button', { name: 'Add Kuy Teav' }).click()
     }
     await page.getByRole('button', { name: /View cart/ }).click()
     await page.getByLabel('Note for the whole order').fill(note)
     await page.getByRole('button', { name: /Send order · / }).click()
     await page
          .getByRole('alertdialog', { name: 'Send order to the kitchen?' })
          .getByRole('button', { name: 'Send order' })
          .click()
     await expect(page.getByRole('heading', { name: 'Order placed!' })).toBeVisible()
}

test('a ticket goes New → Preparing → Ready → served; the guest sees each step', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, 2, 'Allergy: peanuts!')

     await apiLogin(page, testOwner)
     // The sidebar links to it; it opens full screen (no sidebar), with a way back to Orders
     await page.goto('/orders')
     await page.getByRole('link', { name: 'Kitchen display' }).click()
     await expect(page).toHaveURL(/\/kitchen$/)
     await expect(page.getByRole('heading', { name: /^Kitchen Display/ })).toBeVisible()
     await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0)
     await expect(page.getByRole('link', { name: 'Orders' })).toHaveAttribute('href', '/orders')
     await expect(page.getByText(/^Live · synced \d+s ago$/)).toBeVisible()

     const column = (name: string) => page.getByRole('region', { name })
     const ticket = (name: string) =>
          column(name).getByRole('article', { name: /^Order #\d{4} · Table T01$/ })

     // New: the table, the order line, the timer, the dishes and the note in amber
     const fresh = ticket('New orders')
     await expect(fresh).toBeVisible()
     await expect(fresh).toContainText(/#\d{4} · 2 items · QR/)
     await expect(fresh).toContainText(/\d+:\d{2} elapsed/)
     await expect(fresh).toContainText('2× Kuy Teav')
     await expect(fresh).toContainText('Allergy: peanuts!')

     if (process.env.E2E_SCREENSHOTS) {
          await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/kitchen-display.png` })
     }

     // Accept = start cooking: straight to Preparing; the guest sees "Being prepared"
     await fresh.getByRole('button', { name: 'Accept' }).click()
     const cooking = ticket('Preparing')
     await expect(cooking).toBeVisible()
     await expect(column('New orders')).toContainText('No new orders')
     await guest.goto(guestOrdersUrl)
     await expect(guest.getByText('Being prepared', { exact: true })).toBeVisible()

     // A dish can be ticked off (this screen only), and unticked
     const dish = cooking.getByRole('button', { name: '2× Kuy Teav done' })
     await dish.click()
     await expect(dish).toHaveAttribute('aria-pressed', 'true')
     await dish.click()
     await expect(dish).toHaveAttribute('aria-pressed', 'false')

     await cooking.getByRole('button', { name: 'Mark ready' }).click()
     const ready = ticket('Ready to serve')
     await expect(ready).toBeVisible()
     await guest.reload()
     await expect(guest.getByText('Ready — on its way to you', { exact: true })).toBeVisible()

     // Served: off the board
     await ready.getByRole('button', { name: 'Served' }).click()
     await expect(column('Ready to serve')).toContainText('Nothing waiting to be served')
     await guest.reload()
     await expect(guest.getByText('Served', { exact: true })).toBeVisible()
     await guest.close()
})

test('Reject asks first, then cancels the new order', async ({ page, browser }) => {
     const guest = await browser.newPage()
     await guestOrders(guest, 1, 'No chilli')

     await apiLogin(page, testOwner)
     await page.goto('/kitchen')
     const fresh = page
          .getByRole('region', { name: 'New orders' })
          .getByRole('article', { name: /Table T01$/ })
     await fresh.getByRole('button', { name: 'Reject' }).click()
     const dialog = page.getByRole('alertdialog', { name: /^Reject order #\d{4}\?$/ })
     await dialog.getByRole('button', { name: 'Keep order' }).click()
     await expect(fresh).toBeVisible()

     await fresh.getByRole('button', { name: 'Reject' }).click()
     await dialog.getByRole('button', { name: 'Reject' }).click()
     await expect(page.getByRole('region', { name: 'New orders' })).toContainText('No new orders')
     await guest.goto(guestOrdersUrl)
     await expect(guest.getByText('Cancelled', { exact: true }).first()).toBeVisible()
     await guest.close()
})

test('a cook signs in with their PIN: My shift to clock in, then straight to the kitchen display', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/staff')
     await page.getByRole('button', { name: 'Add staff' }).click()
     const drawer = page.getByRole('dialog', { name: 'Add staff' })
     await drawer.getByLabel('Name').fill('Chef Dara')
     await drawer.getByRole('radio', { name: 'Kitchen' }).click()
     await drawer.getByLabel('4-digit PIN').fill('5678')
     await drawer.getByRole('button', { name: 'Save' }).click()
     await expect(drawer).toBeHidden()

     await page.getByRole('button', { name: 'Use this device for staff sign-in' }).click()
     await page
          .getByRole('alertdialog')
          .getByRole('button', { name: 'Use this device for staff sign-in' })
          .click()
     await expect(page).toHaveURL(/\/staff-sign-in/)
     const typePin = async (pin: string) => {
          for (const digit of pin) {
               await page.getByRole('button', { name: digit, exact: true }).click()
          }
     }

     // Off shift: My shift first, to clock in
     await typePin('5678')
     await expect(page).toHaveURL(/\/my-shift/)
     await page.getByRole('button', { name: 'Clock in' }).click()
     await expect(page.getByText(/^On shift since/)).toBeVisible()

     // On shift: the next sign-in opens the kitchen display, with a way back to My shift
     await page.getByRole('button', { name: 'Switch staff' }).click()
     await typePin('5678')
     await expect(page).toHaveURL(/\/kitchen$/)
     await expect(page.getByRole('heading', { name: /^Kitchen Display/ })).toBeVisible()
     await expect(page.getByRole('link', { name: 'My shift' })).toHaveAttribute('href', '/my-shift')
})
