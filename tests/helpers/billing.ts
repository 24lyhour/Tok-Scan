import config from '@payload-config'
import { expect, type Page } from '@playwright/test'
import { getPayload } from 'payload'

import { testRestaurant } from './test-owner'

/**
 * Open the branch's cash drawer with `float` dollars and no Riel (Billing → Cash drawer). Cash payments need an
 * open drawer (Module 3 spec §4).
 */
export async function openCashDrawer(page: Page, float: string) {
     await page.goto('/billing/drawer')
     await page.waitForLoadState('networkidle')
     await page.getByRole('button', { name: 'Open drawer' }).click()
     const dialog = page.getByRole('dialog', { name: 'Open the cash drawer' })
     await dialog.getByLabel('Starting cash (float, USD)').fill(float)
     // Every amount is typed, even 0 (decided 2026-12-16)
     await dialog.getByLabel('Starting Riel (float, KHR)').fill('0')
     await dialog.getByRole('button', { name: 'Open drawer' }).click()
     await expect(page.getByText('Cash drawer opened')).toBeVisible()
}

/**
 * Earlier orders placed 5 minutes ago: the guest anti-spam limit (3 orders per table in 2 minutes)
 * doesn't stop the next test order. The adapter writes the time as given.
 */
async function olderOrders() {
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'orders',
          where: { 'tenant.slug': { equals: testRestaurant.slug } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const earlier = new Date(Date.now() - 5 * 60_000).toISOString()
     for (const o of docs) {
          await payload.db.updateOne({
               collection: 'orders',
               id: o.id,
               data: { placedAt: earlier },
          })
     }
}

/** A guest at the table (its QR link) sends one Fish Amok and lands on their orders */
export async function guestOrders(page: Page, tableUrl: string) {
     await olderOrders()
     await page.goto(tableUrl)
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByRole('button', { name: /View cart/ }).click()
     await page.getByRole('button', { name: /Send order · / }).click()
     await page
          .getByRole('alertdialog', { name: 'Send order to the kitchen?' })
          .getByRole('button', { name: 'Send order' })
          .click()
     await expect(page.getByRole('heading', { name: 'Order placed!' })).toBeVisible()
}

/** Staff take the table's order through the kitchen display: Accept → Ready → Served */
export async function serve(page: Page, table = 'T01') {
     await page.goto('/kitchen')
     const ticket = (column: string) =>
          page
               .getByRole('region', { name: column })
               .getByRole('article', { name: new RegExp(`Table ${table}$`) })
     await ticket('New orders').getByRole('button', { name: 'Accept' }).click()
     await ticket('Preparing').getByRole('button', { name: 'Mark ready' }).click()
     await ticket('Ready to serve').getByRole('button', { name: 'Served' }).click()
     await expect(page.getByRole('region', { name: 'Ready to serve' })).toContainText(
          'Nothing waiting to be served',
     )
}
