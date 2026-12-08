/**
 * Payments (sidebar): where each method can be used — the guest menu and the POS (docs/modules/
 * 04-payments.md §2.5). No cash from the menu but cash at the counter; cash off at the POS is off
 * for guests too; the POS's Take payment shows only what is on.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { guestOrders, serve } from '../helpers/billing'
import {
     createTestRestaurant,
     resetTestOwner,
     testOwner,
     testRestaurant,
} from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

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
               name: { en: 'Fish Amok' },
               price: 10,
               status: 'active',
          },
          overrideAccess: true,
     })
})

test('Cash: off on the guest menu, still on the POS; off on the POS, off everywhere', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`)
     await guest.close()
     await apiLogin(page, testOwner)
     await serve(page)

     await page.goto('/payments')
     const guestCash = page.getByRole('switch', { name: 'Cash · Guest menu' })
     const posCash = page.getByRole('switch', { name: 'Cash · POS' })
     await expect(guestCash).toBeChecked()
     await expect(posCash).toBeChecked()

     // No cash from the menu: the cashier still takes cash
     await guestCash.click()
     await expect(guestCash).not.toBeChecked()
     await expect(posCash).toBeChecked()

     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: {
               'tenant.slug': { equals: testRestaurant.slug },
               status: { not_equals: 'closed' },
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const payUrl = `/pos?visit=${docs[0]!.id}&pay=1`
     await page.goto(payUrl)
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await expect(pay.getByRole('radio', { name: 'Cash' })).toBeVisible()

     // Cash off at the POS: gone from Take payment; and from the menu (already off)
     await page.goto('/payments')
     await posCash.click()
     await expect(posCash).not.toBeChecked()
     // Cash on for guests again: needs it on the POS, so it comes back there too
     await guestCash.click()
     await expect(guestCash).toBeChecked()
     await expect(posCash).toBeChecked()
     await posCash.click()
     await expect(posCash).not.toBeChecked()
     await expect(guestCash).not.toBeChecked()

     await page.goto(payUrl)
     await expect(pay.getByRole('radio', { name: 'KHQR' })).toBeVisible()
     await expect(pay.getByRole('radio', { name: 'Cash' })).toHaveCount(0)
})
