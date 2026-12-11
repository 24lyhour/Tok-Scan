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

test('Exchange rates: add one (a wrong one is refused), the POS uses it; use an earlier one today, edit, delete; the last one stays', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/rates')
     const inUse = page.getByTestId('rate-in-use')
     const list = page.getByRole('table', { name: 'Exchange rates' })
     const rows = list.locator('tbody tr')
     // A new branch: the rate from its setup, in use
     await expect(inUse).toContainText('1 USD = 4,100 KHR')
     await expect(rows).toHaveCount(1)
     await expect(rows.first()).toContainText('Branch setup')

     // Add a rate: out of range refused, then 4,000 — in use at once
     await page.getByRole('button', { name: 'Add rate' }).click()
     const dialog = page.getByRole('dialog', { name: 'Add an exchange rate' })
     const rate = dialog.getByLabel('1 USD =')
     await rate.fill('50')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(
          dialog.getByText('Type a rate between 1,000 and 10,000 Riel per dollar.'),
     ).toBeVisible()
     await rate.fill('4,000')
     await expect(dialog.getByText('$10.00 ≈ KHR 40,000')).toBeVisible()
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toBeHidden()
     await expect(inUse).toContainText('1 USD = 4,000 KHR')
     await expect(rows).toHaveCount(1)
     await expect(rows.first()).toContainText('In use')

     // The POS's Take payment: $10 + VAT 10% = $11.00 ≈ KHR 44,000 @ 4,000
     await page.goto('/pos')
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByRole('button', { name: 'Send & charge' }).click()
     const pay = page.getByRole('dialog', { name: /^Take payment/ })
     await expect(pay.getByText(/^≈\s*KHR\s*44,000 @ 4,000$/).first()).toBeVisible()
     await pay.getByRole('button', { name: 'Close' }).click()

     // A second rate, then the earlier one again "from today"
     await page.goto('/settings/rates')
     await page.getByRole('button', { name: 'Add rate' }).click()
     await dialog.getByLabel('1 USD =').fill('4200')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(inUse).toContainText('1 USD = 4,200 KHR')
     await expect(rows).toHaveCount(2)
     await expect(rows.nth(1)).toContainText('Earlier')
     await page.getByRole('button', { name: 'Use today · 1 USD = 4,000 KHR' }).click()
     await expect(page.getByText('In use now: 1 USD = 4,000 KHR')).toBeVisible()
     await expect(inUse).toContainText('1 USD = 4,000 KHR')
     await expect(rows.first()).toContainText('1 USD = 4,000 KHR')

     // Correct the earlier one: only its number changes, the one in use stays
     await page.getByRole('button', { name: 'Edit · 1 USD = 4,200 KHR' }).click()
     const edit = page.getByRole('dialog', { name: 'Correct this rate' })
     await edit.getByLabel('1 USD =').fill('4,250')
     await edit.getByRole('button', { name: 'Save' }).click()
     await expect(edit).toBeHidden()
     await expect(rows.nth(1)).toContainText('1 USD = 4,250 KHR')
     await expect(inUse).toContainText('1 USD = 4,000 KHR')

     // Delete the one in use: the one before is in use again
     await page.getByRole('button', { name: 'Delete · 1 USD = 4,000 KHR' }).click()
     const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog', { name: /^Delete/ }))
     await expect(
          confirm.getByText('It’s the rate in use: the one before it is in use again.'),
     ).toBeVisible()
     await confirm.getByRole('button', { name: 'Delete' }).click()
     await expect(page.getByText('Deleted. In use: 1 USD = 4,250 KHR')).toBeVisible()
     await expect(inUse).toContainText('1 USD = 4,250 KHR')
     await expect(rows).toHaveCount(1)

     // The last one can't be deleted
     await page.getByRole('button', { name: 'Delete · 1 USD = 4,250 KHR' }).click()
     await expect(
          confirm.getByText(
               'A branch always keeps one rate: add a new one before deleting this one.',
          ),
     ).toBeVisible()
     await expect(confirm.getByRole('button', { name: 'Delete' })).toHaveCount(0)
     await confirm.getByRole('button', { name: 'Cancel' }).click()

     // Scheduled from tomorrow: listed on top, the rate in use doesn't change yet
     await page.getByRole('button', { name: 'Add rate' }).click()
     await dialog.getByLabel('1 USD =').fill('4,300')
     await dialog.getByRole('radio', { name: 'On a date' }).click()
     await expect(dialog.getByLabel('Start date')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/)
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toBeHidden()
     await expect(rows).toHaveCount(2)
     await expect(rows.first()).toContainText('1 USD = 4,300 KHR')
     await expect(rows.first()).toContainText('Scheduled')
     await expect(
          page
               .getByRole('navigation', { name: 'Rates & taxes' })
               .getByRole('link', { name: /Exchange rate/ }),
     ).toContainText('1 scheduled')
     await expect(inUse).toContainText('1 USD = 4,250 KHR')
     // Can't wait for tomorrow? Use it today
     await page.getByRole('button', { name: 'Use today · 1 USD = 4,300 KHR' }).click()
     await expect(page.getByText('In use now: 1 USD = 4,300 KHR')).toBeVisible()
     await expect(inUse).toContainText('1 USD = 4,300 KHR')
     await expect(rows.first()).toContainText('In use')

     // Back to 4,100 for the other tests
     await page.getByRole('button', { name: 'Add rate' }).click()
     await dialog.getByLabel('1 USD =').fill('4100')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(inUse).toContainText('1 USD = 4,100 KHR')
})

test('Exchange rate on Automatic: today’s market rate, rounded; back to Manual keeps it', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/rates')
     await page.getByRole('radio', { name: 'Automatic (daily)' }).click()
     await expect(
          page.getByText('Today’s market rate is fetched when you save, then once a day.'),
     ).toBeVisible()
     await expect(page.getByRole('link', { name: 'Rates By Exchange Rate API' })).toBeVisible()
     await page.getByRole('radio', { name: 'Nearest 100' }).click()
     await page.getByRole('button', { name: 'Save', exact: true }).click()

     // Needs the internet (ExchangeRate-API): offline, it says so and nothing changes
     const saved = page.getByText(/^Exchange rate saved: 1 USD = [\d,]+00 KHR$/)
     const offline = page.getByRole('alert').getByText(/market rate couldn’t be fetched/)
     await expect(saved.or(offline)).toBeVisible({ timeout: 15_000 })
     if (await offline.isVisible()) return

     await expect(page.getByTestId('market-rate')).toContainText(
          /Market rate: 1 USD = [\d,.]+ KHR · updated/,
     )
     await expect(page.getByRole('button', { name: 'Refresh now' })).toBeVisible()
     const rows = page.getByRole('table', { name: 'Exchange rates' }).locator('tbody tr')
     await expect(rows.first()).toContainText('In use')

     // Manual again: the rate in use stays until a rate is added
     const before = await page.getByTestId('rate-in-use').textContent()
     await page.getByRole('radio', { name: 'Manual' }).click()
     await page.getByRole('button', { name: 'Save', exact: true }).click()
     await expect(page.getByText('Manual: the rate changes only when you add one.')).toBeVisible()
     await expect(page.getByTestId('rate-in-use')).toHaveText(before ?? '')
     await expect(page.getByRole('button', { name: 'Refresh now' })).toHaveCount(0)
})

test('Taxes & charges: service charge on, VAT changed — the example and the POS follow; then back', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/rates')
     await expect(page.getByRole('heading', { name: 'Rates & taxes' })).toBeVisible()
     // The Settings tab is in view, and the switch opens the taxes
     await expect(page.getByRole('link', { name: 'Rates & taxes' })).toBeInViewport()
     const switcher = page.getByRole('navigation', { name: 'Rates & taxes' })
     await switcher.getByRole('link', { name: /Taxes & charges/ }).click()
     await expect(page).toHaveURL(/view=taxes/)
     const vat = page.getByTestId('tax-vat')
     const service = page.getByTestId('tax-service')
     const example = page.getByTestId('tax-example')
     await expect(vat).toContainText('VAT 10%')
     const serviceSwitch = page.getByRole('switch', { name: 'Service charge' })
     const startedOn = (await serviceSwitch.getAttribute('aria-checked')) === 'true'
     if (startedOn) {
          await serviceSwitch.click()
          await expect(
               page.getByText('Service charge is off: new bills won’t have it.'),
          ).toBeVisible()
     }
     await expect(service).toContainText('Off: not on new bills.')
     await expect(example).toHaveText(
          'Example, a $10.00 dine-in bill: service $0.00 · VAT $1.00 · total $11.00',
     )

     // Service charge on (5%): VAT is on subtotal + service
     await serviceSwitch.click()
     await expect(page.getByText('Service charge is on for new bills.')).toBeVisible()
     await expect(switcher.getByRole('link', { name: /Taxes & charges/ })).toContainText('2 on')
     await expect(example).toHaveText(
          'Example, a $10.00 dine-in bill: service $0.50 · VAT $1.05 · total $11.55',
     )

     // VAT to 8%: a wrong % is refused first
     await page.getByRole('button', { name: 'Edit · VAT' }).click()
     const dialog = page.getByRole('dialog', { name: 'Change the VAT %' })
     const percent = dialog.getByLabel('Percentage')
     await percent.fill('150')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog.getByText('Type a percentage between 0 and 100.')).toBeVisible()
     await percent.fill('8')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toBeHidden()
     await expect(vat).toContainText('VAT 8%')
     await page.reload()
     await expect(vat).toContainText('VAT 8%')
     await expect(serviceSwitch).toHaveAttribute('aria-checked', 'true')

     // The POS prices a new sale with them. Takeaway: no service, $10 + 8% VAT = $10.80
     await page.goto('/pos')
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     const total = page
          .getByRole('definition')
          .filter({ hasText: /^\$\d+\.\d\d$/ })
          .last()
     await expect(total).toHaveText('$10.80')
     // Dine-in: $10 + 5% service + 8% VAT on $10.50 = $11.34
     await page.getByRole('link', { name: 'Dine-in', exact: true }).click()
     await expect(total).toHaveText('$11.34')

     // Back as it was for the other tests: VAT 10%, service charge as it started
     await page.goto('/settings/rates?view=taxes')
     await page.getByRole('button', { name: 'Edit · VAT' }).click()
     await dialog.getByLabel('Percentage').fill('10')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(vat).toContainText('VAT 10%')
     if (!startedOn) {
          await serviceSwitch.click()
          await expect(service).toContainText('Off: not on new bills.')
     }
})
