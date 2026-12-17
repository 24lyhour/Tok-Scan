/**
 * Settings → Printer and Offline (decided 2026-12-17): the owner turns on "Print the receipt after
 * each payment" and turns off "Send offline sales by themselves"; both are saved for the branch. With auto print
 * on, a paid sale prints its receipt by itself (in a hidden frame, no new tab). The POS register
 * fits the screen: Send & charge stays in sight however many dishes are on the ticket.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { openCashDrawer } from '../helpers/billing'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

let outletId: number

test.beforeAll(async () => {
     await resetTestOwner()
     const orgId = await createTestRestaurant()
     const payload = await getPayload({ config })
     const category = await payload.create({
          collection: 'categories',
          data: { tenant: orgId, name: { en: 'Khmer Classics' } },
          overrideAccess: true,
     })
     for (let i = 1; i <= 12; i++) {
          await payload.create({
               collection: 'products',
               data: {
                    tenant: orgId,
                    category: category.id,
                    name: { en: `Dish ${i}` },
                    price: 10,
                    status: 'active',
               },
               overrideAccess: true,
          })
     }
     const { docs } = await payload.find({
          collection: 'outlets',
          where: { tenant: { equals: orgId } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     outletId = docs[0]!.id
})

test('the owner switches auto print on (Printer) and auto send off (Offline)', async ({ page }) => {
     await apiLogin(page, testOwner)
     // Printer: this device's printer and a test page, then Auto print (off by default)
     await page.goto('/settings/printer')
     await expect(page.getByRole('heading', { name: 'Printer', exact: true })).toBeVisible()
     await expect(page.getByRole('switch', { name: 'Print on this device' })).toBeChecked()
     await expect(page.getByRole('button', { name: 'Print a test page' })).toBeVisible()
     const print = page.getByRole('switch', { name: 'Print the receipt after each payment' })
     await expect(print).not.toBeChecked()
     await print.click()
     await expect(page.getByText('On: the receipt prints by itself')).toBeVisible()
     await expect(page.getByText('Saved').first()).toBeVisible()

     // Offline: sent by themselves (on by default)
     await page.getByRole('link', { name: 'Offline' }).click()
     await expect(page.getByRole('heading', { name: 'Offline sales' })).toBeVisible()
     const send = page.getByRole('switch', { name: 'Send offline sales by themselves' })
     await expect(send).toBeChecked()
     await send.click()
     await expect(page.getByText('Off: when the internet is back, the cashier sees')).toBeVisible()

     await expect
          .poll(async () => {
               const payload = await getPayload({ config })
               const outlet = await payload.findByID({
                    collection: 'outlets',
                    id: outletId,
                    depth: 0,
                    overrideAccess: true,
               })
               return [outlet.autoPrintReceipt, outlet.offlineAutoSync]
          })
          .toEqual([true, false])
     await page.reload()
     await expect(send).not.toBeChecked()
     // The old address opens Printer
     await page.goto('/settings/pos')
     await expect(page).toHaveURL(/\/settings\/printer$/)
     await expect(print).toBeChecked()
})

test('a paid sale prints its receipt by itself; Send & charge stays in sight', async ({ page }) => {
     await page.setViewportSize({ width: 1440, height: 900 })
     await apiLogin(page, testOwner)
     await openCashDrawer(page, '50')
     await page.goto('/pos')
     await page.waitForLoadState('networkidle')
     for (let i = 1; i <= 12; i++) {
          await page.getByRole('button', { name: `Add Dish ${i}`, exact: true }).click()
     }
     const charge = page.getByRole('button', { name: 'Send & charge' })
     // The page doesn't scroll: the dishes and the ticket's items scroll on their own
     await expect(charge).toBeInViewport({ ratio: 1 })
     expect(
          await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
     ).toBeLessThanOrEqual(1)

     await charge.click()
     const pay = page.getByRole('dialog', { name: /^Take payment · Takeaway #\d{4}$/ })
     await expect(pay).toBeVisible()
     await page.waitForLoadState('networkidle')
     await pay.getByRole('radio', { name: 'KHQR' }).click()
     await pay.getByRole('button', { name: /^Confirm KHQR · / }).click()
     const paid = page.getByRole('heading', { name: /^Paid · INV-/ })
     await expect(paid).toBeVisible()
     const invoice = (await paid.textContent())!.replace('Paid · ', '').trim()

     // Printed by itself: the receipt in a hidden frame, no new tab
     const frame = page.locator('iframe#tok-scan-receipt-print')
     await expect(frame).toHaveAttribute('src', `/receipt/${invoice}?print=1`)
     await expect(
          page.frameLocator('iframe#tok-scan-receipt-print').getByText(invoice),
     ).toBeVisible()
     expect(page.context().pages()).toHaveLength(1)
})
