/**
 * Bill & cash payment (Module 3, docs/modules/03-billing.md). A guest orders by QR, opens the bill
 * and asks for it; staff see "Bill requested" on Billing, take cash, the change shows in USD and
 * Riel; Confirm saves a Paid invoice and closes the table; the guest's phone shows the receipt —
 * and only that phone (the next guests at the table see nothing).
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { openCashDrawer } from '../helpers/billing'
import {
     createTestRestaurant,
     resetTestOwner,
     testOwner,
     testRestaurant,
} from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

const tableUrl = `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`
const billUrl = `/r/${testRestaurant.slug}/t/T01/bill?k=e2ekey01`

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

/** A guest at T01 sends one Fish Amok and lands on their orders */
async function guestOrders(page: Page) {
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
async function serve(page: Page) {
     await page.goto('/kitchen')
     const ticket = (column: string) =>
          page.getByRole('region', { name: column }).getByRole('article', { name: /Table T01$/ })
     await ticket('New orders').getByRole('button', { name: 'Accept' }).click()
     await ticket('Preparing').getByRole('button', { name: 'Mark ready' }).click()
     await ticket('Ready to serve').getByRole('button', { name: 'Served' }).click()
     await expect(page.getByRole('region', { name: 'Ready to serve' })).toContainText(
          'Nothing waiting to be served',
     )
}

test('guest asks for the bill, staff take cash with change, the guest gets the receipt', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest)

     // The guest's bill: totals and Riel; not payable while the dish is still coming
     await guest.getByRole('link', { name: 'View bill' }).click()
     await expect(guest.getByRole('heading', { name: 'Your bill' })).toBeVisible()
     await expect(guest.getByRole('list', { name: 'Items' })).toContainText('Fish Amok')
     await expect(guest.getByText('$11.55')).toBeVisible()
     await expect(guest.getByText(/^≈ .*47,400.* @ 4,100$/)).toBeVisible()
     await expect(guest.getByText(/Some dishes are still on their way/)).toBeVisible()
     await guest.waitForLoadState('networkidle')
     await guest.getByRole('button', { name: 'Request bill' }).click()
     await expect(guest.getByRole('heading', { name: 'Bill requested' })).toBeVisible()
     await expect(guest).toHaveURL(/[?&]v=/)

     await apiLogin(page, testOwner)
     // Billing: refused until the order is served
     await page.goto('/orders')
     await page.getByRole('link', { name: 'Billing' }).click()
     await expect(page).toHaveURL(/\/billing$/)
     const tables = page.getByRole('region', { name: 'Tables to pay' })
     await expect(tables.getByRole('link', { name: /Table T01/ })).toContainText('Bill requested')
     await expect(page.getByRole('heading', { name: 'Bill · Table T01' })).toBeVisible()
     await expect(page.getByText('Serve or cancel the remaining orders first.')).toBeVisible()

     await serve(page)
     // Cash needs the open drawer (Module 3 spec §4)
     await page.goto('/billing')
     await expect(page.getByText('The cash drawer is closed. Open it first')).toBeVisible()
     await expect(page.getByRole('region', { name: 'Cash' })).toHaveCount(0)
     await openCashDrawer(page, '50')
     await page.goto('/billing')
     await expect(page.getByRole('link', { name: /^Drawer: \$50\.00 · open since / })).toBeVisible()
     const cash = page.getByRole('region', { name: 'Cash' })
     await expect(cash).toContainText('$11.55')
     await expect(cash.getByRole('button', { name: /^Confirm cash/ })).toBeDisabled()

     // Too little, then $20 from the quick amounts: $8.45 back, ≈ 34,600 Riel
     await cash.getByRole('textbox', { name: 'Received (USD)' }).fill('10')
     await expect(cash).toContainText('Not enough received yet')
     await cash
          .getByRole('group', { name: 'Quick amounts' })
          .getByRole('button', { name: '$20.00' })
          .click()
     await expect(cash.getByRole('textbox', { name: 'Received (USD)' })).toHaveValue('20.00')
     await expect(cash).toContainText('$8.45')
     await expect(cash).toContainText(/34,600/)
     await cash.getByRole('button', { name: 'Confirm cash · $11.55' }).click()
     await expect(page.getByText(/^Paid · INV-E2EBST-\d{4}-00001$/)).toBeVisible()

     // The table is free; the invoice is in today's list
     await expect(tables).toContainText('No table to pay right now.')
     const paid = page.getByRole('table', { name: 'Paid today' })
     await expect(paid).toContainText(/INV-E2EBST-\d{4}-00001/)
     await expect(paid).toContainText('$11.55')
     await expect(paid).toContainText('Cash')
     // The cash is in the drawer
     await expect(page.getByRole('link', { name: /^Drawer: \$61\.55 · / })).toBeVisible()

     // The guest's phone (its private link): paid, with the receipt
     await guest.reload()
     await expect(guest.getByRole('heading', { name: 'Payment successful' })).toBeVisible()
     const receipt = guest.getByRole('region', { name: testRestaurant.name })
     await expect(receipt).toContainText(/INV-E2EBST-\d{4}-00001/)
     await expect(receipt).toContainText('Fish Amok')
     await expect(receipt).toContainText('Paid · Cash')
     await expect(receipt).toContainText(/Received\s*\$20\.00/)
     await expect(receipt).toContainText(/Change\s*\$8\.45/)

     // The next guests scanning the same table see no bill and no receipt
     const next = await browser.newPage()
     await next.goto(billUrl)
     await expect(next.getByRole('heading', { name: 'Your bill' })).toBeVisible()
     await expect(next.getByText('Nothing to pay yet.')).toBeVisible()
     await expect(next.getByRole('heading', { name: 'Payment successful' })).toHaveCount(0)
     await next.close()
     await guest.close()
})

test('the Orders page sends the table to Billing with "Take payment"', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest)
     await guest.close()

     await apiLogin(page, testOwner)
     await serve(page)
     // Billing lists the table (not requested: still dining), nothing chosen yet
     await page.goto('/billing')
     await expect(page.getByText('Choose a table to see its bill.')).toBeVisible()
     await expect(
          page.getByRole('region', { name: 'Tables to pay' }).getByRole('link', {
               name: /Table T01/,
          }),
     ).toContainText('Dining')

     // Orders: pick T01 on the floor plan → its running bill → Take payment
     await page.goto('/orders')
     await page.waitForLoadState('networkidle')
     const floor = page.getByRole('application', { name: /^Floor plan of / })
     await floor.focus()
     await floor.press('ArrowRight')
     await expect(page.getByText('Running bill · $11.55')).toBeVisible()
     await page.getByRole('link', { name: 'Take payment' }).click()
     await expect(page).toHaveURL(/\/billing\?visit=\d+$/)
     await expect(page.getByRole('heading', { name: 'Bill · Table T01' })).toBeVisible()
     const cash = page.getByRole('region', { name: 'Cash' })
     await cash
          .getByRole('group', { name: 'Quick amounts' })
          .getByRole('button', {
               name: 'Exact',
          })
          .click()
     await expect(cash).toContainText('Change to return')
     await cash.getByRole('button', { name: 'Confirm cash · $11.55' }).click()
     // The month's running number goes on
     await expect(page.getByText(/^Paid · INV-E2EBST-\d{4}-00002$/)).toBeVisible()
})

test('Cash drawer: pay in and out, count and close — over or short needs a note', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/billing')
     await page.getByRole('link', { name: 'Cash drawer' }).click()
     await expect(page).toHaveURL(/\/billing\/drawer$/)
     const drawer = page.getByRole('region', { name: 'Cash drawer' })
     // Float $50 + the two cash bills above
     await expect(drawer).toContainText('2 payments')
     await expect(drawer).toContainText(/Expected in drawer\s*\$73\.10/)

     // Pay out: never more than the drawer holds; then $3.10 for ice
     await page.getByRole('button', { name: 'Pay in / out' }).click()
     let dialog = page.getByRole('dialog', { name: 'Pay in / pay out' })
     await dialog.getByLabel('Amount (USD)').fill('1000')
     await dialog.getByLabel('Reason').fill('Ice from the market')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog.getByText('There isn’t that much cash in the drawer.')).toBeVisible()
     await dialog.getByLabel('Amount (USD)').fill('3.10')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toHaveCount(0)
     await expect(drawer).toContainText(/Expected in drawer\s*\$70\.00/)

     // Pay in $10 of change from the bank
     await page.getByRole('button', { name: 'Pay in / out' }).click()
     dialog = page.getByRole('dialog', { name: 'Pay in / pay out' })
     await dialog.getByRole('radio', { name: 'Pay in' }).click()
     await dialog.getByLabel('Amount (USD)').fill('10')
     await dialog.getByLabel('Reason').fill('Change from the bank')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toHaveCount(0)
     await expect(drawer).toContainText(/Expected in drawer\s*\$80\.00/)
     const moves = page.getByRole('table', { name: 'Pay ins and outs' })
     await expect(moves).toContainText('Ice from the market')
     await expect(moves).toContainText('−$3.10')
     await expect(moves).toContainText('+$10.00')

     // Close: $60 + 41,000 Riel (= $10 at 4,100) = $70 counted, $10 short → a note is required
     await drawer.getByRole('button', { name: 'Close drawer' }).click()
     dialog = page.getByRole('dialog', { name: 'Close the cash drawer' })
     await dialog.getByLabel('Counted dollars (USD)').fill('60')
     await dialog.getByLabel('Counted Riel (KHR)').fill('41000')
     await expect(dialog).toContainText(/Counted\s*\$70\.00/)
     await expect(dialog).toContainText(/Difference\s*−\$10\.00\s*Short/)
     await dialog.getByRole('button', { name: 'Close drawer' }).click()
     await expect(dialog.getByText('The count doesn’t match: say why in a note.')).toBeVisible()
     await dialog.getByLabel('Note').fill('Paid the ice twice')
     await dialog.getByRole('button', { name: 'Close drawer' }).click()
     await expect(page.getByText('Cash drawer closed')).toBeVisible()

     // Closed: the history keeps the count; cash can't be taken until it opens again
     await expect(page.getByRole('heading', { name: 'The cash drawer is closed' })).toBeVisible()
     const history = page.getByRole('table', { name: 'Closed drawers' })
     await expect(history).toContainText('$80.00')
     await expect(history).toContainText('$70.00')
     await expect(history).toContainText('Short −$10.00')
     await expect(history).toContainText('Paid the ice twice')
})

test('Close table by hand only at $0: a visit whose orders were all rejected', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest)
     await guest.close()

     await apiLogin(page, testOwner)
     await page.goto('/kitchen')
     const fresh = page
          .getByRole('region', { name: 'New orders' })
          .getByRole('article', { name: /Table T01$/ })
     await fresh.getByRole('button', { name: 'Reject' }).click()
     await page
          .getByRole('alertdialog', { name: /^Reject order #\d{4}\?$/ })
          .getByRole('button', { name: 'Reject' })
          .click()
     await expect(page.getByRole('region', { name: 'New orders' })).toContainText('No new orders')

     await page.goto('/orders')
     await page.waitForLoadState('networkidle')
     const floor = page.getByRole('application', { name: /^Floor plan of / })
     await floor.focus()
     await floor.press('ArrowRight')
     await expect(page.getByText(/^Running bill · \$0(\.00)?$/)).toBeVisible()
     await page.getByRole('button', { name: 'Close table' }).click()
     await page
          .getByRole('alertdialog', { name: 'Close Table T01?' })
          .getByRole('button', { name: 'Close table' })
          .click()
     await expect(page.getByText('Table T01 is free again')).toBeVisible()
})
