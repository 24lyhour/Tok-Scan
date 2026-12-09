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

test('Exchange rate: set in Settings → Payments; a wrong one is refused; the POS uses the new one', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/payments')
     const section = page.getByRole('region', { name: 'Exchange rate' }).or(
          page.locator('section', {
               has: page.getByRole('heading', { name: 'Exchange rate' }),
          }),
     )
     const rate = section.getByLabel('1 USD =')
     await expect(rate).toHaveValue('4,100')
     const save = section.getByRole('button', { name: 'Save rate' })
     await expect(save).toBeDisabled()

     // Out of range: refused
     await rate.fill('50')
     await save.click()
     await expect(
          section.getByText('Type a rate between 1,000 and 10,000 Riel per dollar.'),
     ).toBeVisible()

     // Typed, not saved yet: kept after a reload
     await rate.fill('4,000')
     await expect(section.getByText('$10.00 ≈ KHR 40,000')).toBeVisible()
     await page.reload()
     await expect(rate).toHaveValue('4,000')
     await save.click()
     await expect(page.getByText('Exchange rate saved: 1 USD = 4,000 KHR')).toBeVisible()
     await page.reload()
     await expect(rate).toHaveValue('4,000')
     await expect(save).toBeDisabled()

     // The POS's Take payment: $10 + VAT 10% = $11.00 ≈ KHR 44,000 @ 4,000
     await page.goto('/pos')
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByRole('button', { name: 'Send & charge' }).click()
     const pay = page.getByRole('dialog', { name: /^Take payment/ })
     await expect(pay.getByText(/^≈\s*KHR\s*44,000 @ 4,000$/).first()).toBeVisible()
     await pay.getByRole('button', { name: 'Close' }).click()

     // Back to 4,100 for the other tests
     await page.goto('/settings/payments')
     await rate.fill('4100')
     await save.click()
     await expect(page.getByText('Exchange rate saved: 1 USD = 4,100 KHR')).toBeVisible()
})
