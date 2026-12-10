/**
 * The customer display follows a cash payment (decided 2026-12-10): while the cashier takes cash,
 * the display's green panel shows the method, what the customer handed over (dollars and / or
 * Riel) and the change — and how it goes back — as the cashier types.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { guestOrders, openCashDrawer, serve } from '../helpers/billing'
import {
     createTestRestaurant,
     resetTestOwner,
     testOwner,
     testRestaurant,
} from '../helpers/test-owner'

const tableUrl = `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`

test.beforeAll(async () => {
     await resetTestOwner()
     const orgId = await createTestRestaurant()
     const payload = await getPayload({ config })
     const category = await payload.create({
          collection: 'categories',
          data: { tenant: orgId, name: { en: 'Khmer Classics' } },
          overrideAccess: true,
     })
     // $10: service charge 5% = $0.50, VAT 10% of $10.50 = $1.05 → total $11.55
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

test('Customer display: the cash count and the change follow the cashier', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await guest.close()
     await apiLogin(page, testOwner)
     await serve(page)
     // Cash goes into an open drawer (Module 3 spec §4)
     await openCashDrawer(page, '50')

     // This till, and its display on the second screen (same browser)
     await page.goto('/pos?eat=takeaway')
     await page.getByRole('button', { name: 'Customer display' }).click()
     const pair = page.getByRole('dialog', { name: 'Customer display' })
     const till = (await pair.getByText(/^This till: [A-Z0-9]{6}$/).textContent())!.slice(-6)
     await pair.getByRole('button', { name: 'Close' }).click()
     const screen = await page.context().newPage()
     await screen.goto(`/display?till=${till}`)

     // The table's bill → Take payment (cash)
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
     await page.goto(`/pos?visit=${docs[0]!.id}&pay=1`)
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await pay.getByRole('radio', { name: 'Cash' }).click()
     const panel = screen.getByRole('complementary', { name: 'Paying by Cash' })
     await expect(panel).toContainText('To pay')
     await expect(panel).toContainText('$11.55')

     // Too little: what is still to pay
     await pay.getByRole('textbox', { name: 'Received (USD)' }).fill('10')
     await expect(panel).toContainText('Received')
     await expect(panel).toContainText('$10.00')
     await expect(panel).toContainText('Still to pay')
     await expect(panel).toContainText('$1.55')

     // KHR 50,000 handed over, change in Riel: the change and how it goes back
     await pay.getByRole('textbox', { name: 'Received (USD)' }).fill('')
     await pay.getByRole('textbox', { name: 'Received (KHR)' }).fill('50000')
     await pay.getByRole('radio', { name: 'Riel' }).click()
     await expect(panel).toContainText('KHR 50,000')
     await expect(panel).toContainText('Your change')
     await expect(panel).toContainText('In Riel')
     await screen.screenshot({ path: 'test-results/customer-display-cash.png' })
})
