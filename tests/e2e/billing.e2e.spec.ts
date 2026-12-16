/**
 * Bill & cash payment (Module 3, docs/modules/03-billing.md). A guest orders by QR, opens the bill
 * and asks for it; staff see "Bill requested" on the POS, take cash, the change shows in USD and
 * Riel; Confirm saves a Paid invoice and closes the table; the guest's phone shows the receipt —
 * and only that phone (the next guests at the table see nothing).
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { guestOrders, openCashDrawer, serve } from '../helpers/billing'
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
     // A second table for walk-ins (staff orders on the POS)
     const { docs: outlets } = await payload.find({
          collection: 'outlets',
          where: { tenant: { equals: orgId } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     await payload.create({
          collection: 'tables',
          data: {
               tenant: orgId,
               outlet: outlets[0]!.id,
               number: 2,
               label: 'T02',
               qrKey: 'e2ekey02',
          },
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

test('guest asks for the bill, staff take cash with change, the guest gets the receipt', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)

     // The guest's bill: totals and Riel; not payable while the dish is still coming
     await guest.getByRole('link', { name: 'View bill' }).click()
     await expect(guest.getByRole('heading', { name: 'Your bill' })).toBeVisible()
     await expect(guest.getByRole('list', { name: 'Items' })).toContainText('Fish Amok')
     await expect(guest.getByText('$11.55')).toBeVisible()
     await expect(guest.getByText(/^≈ .*47,400.* @ 4,100$/)).toBeVisible()
     await expect(guest.getByText(/Some dishes are still on their way/)).toBeVisible()
     await guest.waitForLoadState('networkidle')
     // The payment method (guide S08): choose Cash, then "Call staff · pay in cash"
     await guest.getByRole('radio', { name: /^Cash/ }).click()
     await guest.getByRole('button', { name: 'Call staff · pay in cash' }).click()
     await expect(guest.getByRole('heading', { name: 'Bill requested' })).toBeVisible()
     await expect(guest).toHaveURL(/[?&]v=/)

     await apiLogin(page, testOwner)
     // POS: refused until the order is served
     await page.goto('/orders')
     await page
          .getByRole('navigation', { name: 'Billing' })
          .getByRole('link', { name: 'POS' })
          .click()
     await expect(page).toHaveURL(/\/pos$/)
     const tables = page.getByRole('navigation', { name: 'Tables' })
     // Open tables sit under the Dine-in chip; the guest asked to pay in cash
     await tables.getByRole('link', { name: /^Dine-in/ }).click()
     const t01 = page
          .getByRole('dialog', { name: 'Dine-in' })
          .getByRole('link', { name: /Table T01/ })
     await expect(t01).toContainText('Bill requested · Cash')
     await t01.click()
     await expect(page.getByRole('heading', { name: 'Table T01', exact: true })).toBeVisible()
     await expect(page.getByText('Serve or cancel the remaining orders first.')).toBeVisible()
     await expect(page.getByRole('link', { name: /^Charge/ })).toHaveCount(0)

     await serve(page)
     // Charge opens Take payment; cash needs the open drawer (Module 3 spec §4)
     await openBill(page)
     await page.getByRole('link', { name: 'Charge $11.55' }).click()
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await expect(pay).toContainText('Your cash drawer is closed. Open it first')
     await expect(pay.getByRole('button', { name: /^Confirm cash/ })).toBeDisabled()
     await openCashDrawer(page, '50')
     await openBill(page)
     await expect(page.getByRole('link', { name: /^Drawer: \$50\.00 · open since / })).toBeVisible()
     await page.getByRole('link', { name: 'Charge $11.55' }).click()
     await expect(page).toHaveURL(/\/pos\?visit=\d+&pay=1$/)
     const cash = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await expect(cash.getByRole('radio', { name: 'Cash' })).toHaveAttribute('aria-checked', 'true')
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

     // "Paid" with the change, then Next sale; the table is free; the cash is in the drawer; the
     // invoice is in today's list
     await page.getByRole('button', { name: 'Next sale' }).click()
     await expect(page).toHaveURL(/\/pos$/)
     await expect(page.getByRole('heading', { name: 'New sale', exact: true })).toBeVisible()
     await expect(t01).toHaveCount(0)
     await expect(tables.getByRole('link', { name: 'Table T01 · Free' })).toBeVisible()
     await expect(page.getByRole('link', { name: /^Drawer: \$61\.55 · / })).toBeVisible()
     // The tab badges: no table with guests, one invoice paid today
     const tabs = page.getByRole('navigation', { name: 'Billing' })
     await expect(tabs.getByRole('link', { name: /^POS/ })).toHaveText(/^POS\s*0$/)
     await expect(tabs.getByRole('link', { name: /^Paid today/ })).toHaveText(/^Paid today\s*1$/)
     await page.getByRole('link', { name: 'Paid today' }).click()
     await expect(page).toHaveURL(/\/billing$/)
     const paid = page.getByRole('table', { name: 'Paid today' })
     await expect(paid).toContainText(/INV-E2EBST-\d{4}-00001/)
     await expect(paid).toContainText('$11.55')
     await expect(paid).toContainText('Cash')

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

test('the Orders page sends the table to the POS with "Take payment"; the keypad types', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await guest.close()

     await apiLogin(page, testOwner)
     await serve(page)
     // The POS lists the table (not requested: still dining); nothing chosen = a new sale
     await page.goto('/pos')
     await expect(page.getByRole('heading', { name: 'New sale', exact: true })).toBeVisible()
     // Open tables sit under the Dine-in chip
     const tables = page.getByRole('navigation', { name: 'Tables' })
     await tables.getByRole('link', { name: /^Dine-in\s*1 open/ }).click()
     await expect(
          page.getByRole('dialog', { name: 'Dine-in' }).getByRole('link', { name: /Table T01/ }),
     ).toContainText('Dining')
     // Persistent: Esc doesn't close it; its ✕ does
     await page.keyboard.press('Escape')
     await expect(page.getByRole('dialog', { name: 'Dine-in' })).toBeVisible()
     await page
          .getByRole('dialog', { name: 'Dine-in' })
          .getByRole('button', { name: 'Close' })
          .click()
     await expect(page.getByRole('dialog', { name: 'Dine-in' })).toHaveCount(0)

     // The Orders tab keeps the counter tabs; pick T01 on the floor plan → its running bill →
     // Take payment
     await page
          .getByRole('navigation', { name: 'Billing' })
          .getByRole('link', { name: 'Orders' })
          .click()
     await expect(page).toHaveURL(/\/orders$/)
     await expect(
          page.getByRole('navigation', { name: 'Billing' }).getByRole('link', { name: 'Orders' }),
     ).toHaveAttribute('aria-current', 'page')
     await page.waitForLoadState('networkidle')
     const floor = page.getByRole('application', { name: /^Floor plan of / })
     await floor.focus()
     await floor.press('ArrowRight')
     await expect(page.getByText('Running bill · $11.55')).toBeVisible()
     await page.getByRole('link', { name: 'Take payment' }).click()
     await expect(page).toHaveURL(/\/pos\?visit=\d+$/)
     await expect(page.getByRole('heading', { name: 'Table T01', exact: true })).toBeVisible()
     // What was sent: dish, its order, quantity (− 1 +: not paid yet), amount
     await expect(
          page
               .getByRole('list', { name: 'Item' })
               .getByRole('listitem')
               .filter({ hasText: 'Fish Amok' }),
     ).toContainText(/Fish Amok\s*\d{4}\s*1\s*\$10\.00/)
     // The keypad: 1 2 . 5 ⌫ 0 → 12.0 → $0.45 back
     await page.waitForLoadState('networkidle')
     await page.getByRole('link', { name: 'Charge $11.55' }).click()
     const cash = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     const keypad = cash.getByRole('group', { name: 'Keypad' })
     for (const key of ['1', '2', '.', '5']) {
          await keypad.getByRole('button', { name: key, exact: true }).click()
     }
     await keypad.getByRole('button', { name: 'Delete one digit' }).click()
     await keypad.getByRole('button', { name: '0', exact: true }).click()
     await expect(cash.getByRole('textbox', { name: 'Received (USD)' })).toHaveValue('12.0')
     await expect(cash).toContainText('$0.45')
     // Or all in Riel: the Riel field, then Exact ៛ → ៛47,400 (= $11.55 to the ៛100): nothing back
     await cash.getByRole('textbox', { name: 'Received (KHR)' }).click()
     await cash
          .getByRole('group', { name: 'Quick amounts' })
          .getByRole('button', { name: 'Exact ៛' })
          .click()
     await expect(cash.getByRole('textbox', { name: 'Received (KHR)' })).toHaveValue('47400')
     await expect(cash.getByRole('textbox', { name: 'Received (USD)' })).toHaveValue('')
     await expect(cash).toContainText(/Change to return\s*\$0\.00/)
     await expect(cash).toContainText('The table closes by itself once paid')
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
     // Float $50 + the first bill in dollars; the second was paid in Riel, kept apart
     await expect(drawer).toContainText('2 payments')
     await expect(drawer).toContainText(/Expected in drawer\s*\$61\.55/)
     await expect(drawer).toContainText(/Expected in drawer\s*KHR\s47,400/)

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
     await expect(drawer).toContainText(/Expected in drawer\s*\$58\.45/)

     // Pay in $10 of change from the bank
     await page.getByRole('button', { name: 'Pay in / out' }).click()
     dialog = page.getByRole('dialog', { name: 'Pay in / pay out' })
     await dialog.getByRole('radio', { name: 'Pay in' }).click()
     await dialog.getByLabel('Amount (USD)').fill('10')
     await dialog.getByLabel('Reason').fill('Change from the bank')
     // A form is persistent: a tap outside doesn't close it, and a reload keeps what was typed
     await page.mouse.click(5, 5)
     await expect(dialog).toBeVisible()
     await page.reload()
     await page.getByRole('button', { name: 'Pay in / out' }).click()
     await expect(dialog.getByRole('radio', { name: 'Pay in' })).toBeChecked()
     await expect(dialog.getByLabel('Amount (USD)')).toHaveValue('10')
     await expect(dialog.getByLabel('Reason')).toHaveValue('Change from the bank')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toHaveCount(0)
     await expect(drawer).toContainText(/Expected in drawer\s*\$68\.45/)

     // Pay out in Riel: never more Riel than the drawer holds; then ៛7,400 for a tuk-tuk
     await page.getByRole('button', { name: 'Pay in / out' }).click()
     dialog = page.getByRole('dialog', { name: 'Pay in / pay out' })
     // Saved = nothing kept: it opens empty
     await expect(dialog.getByLabel('Reason')).toHaveValue('')
     await dialog.getByRole('radio', { name: 'Pay out' }).click()
     await dialog.getByRole('radio', { name: 'Riel (៛)' }).click()
     await dialog.getByLabel('Amount (KHR)').fill('100000')
     await dialog.getByLabel('Reason').fill('Tuk-tuk to the market')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog.getByText('There isn’t that much cash in the drawer.')).toBeVisible()
     await dialog.getByLabel('Amount (KHR)').fill('7400')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toHaveCount(0)
     await expect(drawer).toContainText(/Expected in drawer\s*KHR\s40,000/)
     // The dollars didn't move
     await expect(drawer).toContainText(/Expected in drawer\s*\$68\.45/)
     const moves = page.getByRole('table', { name: 'Pay ins and outs' })
     await expect(moves).toContainText('Ice from the market')
     await expect(moves).toContainText('−$3.10')
     await expect(moves).toContainText('+$10.00')
     await expect(moves).toContainText(/−KHR\s7,400/)

     // Close: each currency on its own — $60 for $68.45 (short), ៛40,000 for ៛40,000 (even) → a
     // note is required
     await drawer.getByRole('button', { name: 'Close drawer' }).click()
     dialog = page.getByRole('dialog', { name: 'Close the cash drawer' })
     // Counting notes is the default; type the totals instead
     await dialog.getByRole('button', { name: 'Type totals' }).click()
     await dialog.getByLabel('Counted dollars (USD)').fill('60')
     await dialog.getByLabel('Counted Riel (KHR)').fill('40000')
     const count = dialog.getByRole('table', { name: 'Difference' })
     await expect(count.getByRole('row', { name: /^Dollars/ })).toContainText(
          /\$68\.45\s*\$60\.00\s*Short −\$8\.45/,
     )
     await expect(count.getByRole('row', { name: /^Riel/ })).toContainText(
          /KHR\s40,000\s*KHR\s40,000\s*Even/,
     )
     await dialog.getByRole('button', { name: 'Close drawer' }).click()
     await expect(dialog.getByText('The count doesn’t match: say why in a note.')).toBeVisible()
     await dialog.getByLabel('Note').fill('Paid the ice twice')
     // Leave for the next shift (decided 2026-12-15): the float by default; the rest is taken out
     const left = dialog.getByTestId('drawer-left')
     await expect(left.getByLabel('Dollars left')).toHaveValue('50.00')
     // Counted less than the float (change given out of it): never more than counted by default
     await dialog.getByLabel('Counted dollars (USD)').fill('45')
     await expect(left.getByLabel('Dollars left')).toHaveValue('45.00')
     await dialog.getByLabel('Counted dollars (USD)').fill('60')
     await expect(left.getByLabel('Dollars left')).toHaveValue('50.00')
     await left.getByLabel('Dollars left').fill('70')
     await dialog.getByRole('button', { name: 'Close drawer' }).click()
     await expect(dialog.getByText('You can’t leave more than you counted.')).toBeVisible()
     await left.getByLabel('Dollars left').fill('40')
     await expect(left).toContainText(/Taken out \$20\.00 \+ KHR\s40,000/)
     await dialog.getByRole('button', { name: 'Close drawer' }).click()
     await expect(page.getByText('Cash drawer closed')).toBeVisible()

     // The owner's close-out: every drawer today, with what was left and taken out
     const today = page.getByTestId('drawer-today')
     await expect(today).toContainText('Today — all drawers')
     await expect(today.getByRole('table')).toContainText(/\$20\.00 \+ KHR\s40,000/)

     // The next Open drawer starts from the cash the last shift left
     await page.getByRole('button', { name: 'Open drawer' }).click()
     const opening = page.getByRole('dialog', { name: 'Open the cash drawer' })
     await expect(opening.getByTestId('carry-over')).toContainText('left $40.00 in the drawer')
     await expect(opening.getByLabel('Starting cash (float, USD)')).toHaveValue('40.00')
     await opening.getByLabel('Starting cash (float, USD)').fill('38')
     await expect(opening).toContainText('Different from what was left: −$2.00')
     await expect(opening.getByRole('button', { name: 'Start a new drawer instead' })).toBeVisible()
     await opening.getByRole('button', { name: 'Cancel' }).click()

     // Closed: the history keeps the count; cash can't be taken until it opens again
     await expect(page.getByRole('heading', { name: 'Your cash drawer is closed' })).toBeVisible()
     const history = page.getByRole('table', { name: 'Closed drawers' })
     await expect(history).toContainText(/\$68\.45 \+ KHR\s40,000/)
     await expect(history).toContainText(/\$60\.00 \+ KHR\s40,000/)
     await expect(history).toContainText('Dollars · Short −$8.45')
     await expect(history).toContainText('Riel · Even')
     await expect(history).toContainText('Paid the ice twice')

     // Sales Reports → Cash drawers: the same drawer, read only, with the day's over / short
     await page.goto('/reports/drawers')
     const report = page.getByRole('table', { name: 'Cash drawers' })
     await expect(report).toContainText('Dollars · Short −$8.45')
     await expect(report).toContainText('Riel · Even')
     await expect(report).toContainText('Paid the ice twice')
     await expect(page.locator('[data-kpi="usd"]')).toContainText('−$8.45')
})

test('Close table by hand only at $0: a visit whose orders were all rejected', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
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

/** The POS with Table T01 (guests at it) chosen */
/** Table T01's open bill on the POS (the tables sit under the Dining chip: straight to its visit) */
async function openBill(page: Page) {
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: {
               'tenant.slug': { equals: testRestaurant.slug },
               'table.label': { equals: 'T01' },
               status: { not_equals: 'closed' },
          },
          sort: '-startedAt',
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     await page.goto(`/pos?visit=${docs[0]!.id}`)
     await expect(page.getByRole('heading', { name: 'Table T01', exact: true })).toBeVisible()
     await page.waitForLoadState('networkidle')
}

test('a 10% discount (who authorised it), then paid by KHQR', async ({ page, browser }) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await guest.close()
     await apiLogin(page, testOwner)
     await serve(page)
     await openBill(page)

     // $10 − 10% = $9 → service $0.45, VAT $0.95 → $10.40
     await page.getByRole('button', { name: 'Discount', exact: true }).click()
     const dialog = page.getByRole('dialog', { name: 'Discount' })
     await dialog.getByRole('button', { name: '10%' }).click()
     await dialog.getByLabel('Reason').fill('Member')
     // The owner approves by themselves: no PIN on their own browser
     await expect(dialog.getByLabel('Manager PIN')).toHaveCount(0)
     await dialog.getByRole('button', { name: 'Apply discount' }).click()
     await expect(page.getByText('Discount applied')).toBeVisible()
     await expect(page.getByText('Discount · Member 10%')).toBeVisible()
     await expect(page.getByText(`Authorised · ${testOwner.name}`)).toBeVisible()
     await expect(page.getByText('−$1.00')).toBeVisible()

     // KHQR: no cash, no drawer — staff checked their bank app
     await page.getByRole('link', { name: 'Charge $10.40' }).click()
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await pay.getByRole('radio', { name: 'KHQR' }).click()
     await expect(pay).toContainText('check the money arrived in your bank app')
     await pay.getByLabel('Bank reference (optional)').fill('ABA-778812')
     await pay.getByRole('button', { name: 'Confirm KHQR · $10.40' }).click()
     await expect(page.getByText(/^Paid · INV-E2EBST-\d{4}-00003$/)).toBeVisible()
     await page.goto('/billing')
     const paid = page.getByRole('table', { name: 'Paid today' })
     await expect(paid.getByRole('row', { name: /00003/ })).toContainText('KHQR')
     await expect(paid.getByRole('row', { name: /00003/ })).toContainText('$10.40')
})

test('Void an order on the bill: off the bill, with the reason', async ({ page, browser }) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await guest.close()
     await apiLogin(page, testOwner)
     await openBill(page)

     await page.getByRole('button', { name: /^Void order #\d{4}$/ }).click()
     const dialog = page.getByRole('dialog', { name: /^Void order #\d{4}\?$/ })
     await dialog.getByLabel('Reason').fill('Guest changed their mind')
     await dialog.getByRole('button', { name: 'Void' }).click()
     await expect(page.getByText('Order voided')).toBeVisible()
     await expect(page.getByText('Nothing to pay at this table yet.')).toBeVisible()
     // Nothing left to pay: Close unlocks (guide p.14) and frees the table
     await page.getByRole('button', { name: 'Close Table T01' }).click()
     await expect(page.getByText('Table T01 closed')).toBeVisible()
     await expect(
          page
               .getByRole('navigation', { name: 'Tables' })
               .getByRole('link', { name: 'Table T01', exact: true }),
     ).toHaveCount(0)

     // The order's activity keeps why, and who approved it
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               'tenant.slug': { equals: testRestaurant.slug },
               status: { equals: 'cancelled' },
          },
          sort: '-createdAt',
          limit: 1,
          overrideAccess: true,
     })
     expect(docs[0]?.activity?.at(-1)?.note).toBe(`Guest changed their mind · ✓ ${testOwner.name}`)
})

test('Refund part of a cash payment: out of the drawer, never more than is left', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await openCashDrawer(page, '20')
     await page.goto('/billing')
     const paid = page.getByRole('table', { name: 'Paid today' })
     const first = paid.getByRole('row', { name: /00001/ })
     await first.getByRole('button', { name: /^Refund INV-/ }).click()
     let dialog = page.getByRole('dialog', { name: /^Refund INV-E2EBST-\d{4}-00001$/ })
     await expect(dialog).toContainText('max $11.55')
     await dialog.getByLabel('Refund amount (USD)').fill('5')
     await dialog.getByRole('radio', { name: 'Quality complaint' }).click()
     await dialog.getByRole('button', { name: 'Confirm refund' }).click()
     await expect(page.getByText('Refund recorded')).toBeVisible()
     await expect(first).toContainText('Refunded $5.00')
     // $20 float − $5 back to the guest
     await expect(page.getByRole('link', { name: /^Drawer: \$15\.00 · / })).toBeVisible()

     // $6.55 is left: more is refused
     await first.getByRole('button', { name: /^Refund INV-/ }).click()
     dialog = page.getByRole('dialog', { name: /^Refund INV-E2EBST-\d{4}-00001$/ })
     await expect(dialog).toContainText('max $6.55')
     await dialog.getByLabel('Refund amount (USD)').fill('7')
     await dialog.getByRole('button', { name: 'Confirm refund' }).click()
     await expect(dialog.getByText('More than what is left to refund.')).toBeVisible()
})

test('on a staff device, a cashier needs a manager’s PIN for more than 10%', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await guest.close()
     await apiLogin(page, testOwner)
     await serve(page)

     // A cashier and a manager; this browser becomes the counter device
     await page.goto('/staff')
     for (const [name, role, pin] of [
          ['Malis', 'Cashier', '1111'],
          ['Sokha', 'Manager', '2222'],
     ] as const) {
          await page.getByRole('button', { name: 'Add staff' }).click()
          const drawer = page.getByRole('dialog', { name: 'Add staff' })
          await drawer.getByLabel('Name').fill(name)
          await drawer.getByRole('radio', { name: role }).click()
          await drawer.getByLabel('4-digit PIN').fill(pin)
          await drawer.getByRole('button', { name: 'Save' }).click()
          await expect(drawer).toBeHidden()
     }
     await page.getByRole('button', { name: 'Use this device for staff sign-in' }).click()
     await page
          .getByRole('alertdialog')
          .getByRole('button', { name: 'Use this device for staff sign-in' })
          .click()
     await expect(page).toHaveURL(/\/staff-sign-in/)
     for (const digit of '1111') {
          await page.getByRole('button', { name: digit, exact: true }).click()
     }
     await expect(page).toHaveURL(/\/my-shift/)

     await openBill(page)
     await page.getByRole('button', { name: 'Discount', exact: true }).click()
     const dialog = page.getByRole('dialog', { name: 'Discount' })
     await dialog.getByLabel('Discount (%)').fill('15')
     await dialog.getByLabel('Reason').fill('Friend of the owner')
     const pin = dialog.getByLabel('Manager PIN')
     await pin.fill('9999')
     await dialog.getByRole('button', { name: 'Apply discount' }).click()
     await expect(dialog.getByText('Wrong PIN.')).toBeVisible()
     // The cashier's own PIN can't approve more than 10%
     await pin.fill('1111')
     await dialog.getByRole('button', { name: 'Apply discount' }).click()
     await expect(dialog.getByText('This person may not approve this.')).toBeVisible()
     await pin.fill('2222')
     await dialog.getByRole('button', { name: 'Apply discount' }).click()
     await expect(page.getByText('Discount applied')).toBeVisible()
     await expect(page.getByText('Discount · Friend of the owner 15%')).toBeVisible()
     await expect(page.getByText('Authorised · Sokha')).toBeVisible()
})

test('POS: a walk-in sits at a free table — dishes, send, then charge; more for a table', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/pos')
     await page.waitForLoadState('networkidle')

     // Hide tables folds the drawer and the strip away (more room for the dishes); Show brings it back
     const tables = page.getByRole('navigation', { name: 'Tables' })
     await page.getByRole('button', { name: 'Hide tables' }).click()
     await expect(tables).toBeHidden()
     await expect(page.getByText(/^Tables · \d+ open/)).toBeVisible()
     await page.getByRole('button', { name: 'Show tables' }).click()
     await expect(tables).toBeVisible()

     // Walk-ins sit at T02 (free): tap it on the strip, then the dishes
     await tables.getByRole('link', { name: 'Table T02 · Free' }).click()
     await expect(page).toHaveURL(/\/pos\?table=\d+$/)
     await expect(page.getByRole('heading', { name: 'Table T02', exact: true })).toBeVisible()
     await page.waitForLoadState('networkidle')
     const add = page.getByRole('button', { name: 'Add Fish Amok' })
     await add.click()
     await add.click()
     const ticket = page.getByRole('region', { name: 'Table T02', exact: true })
     await expect(ticket).toContainText('Fish Amok')
     await expect(ticket).toContainText('$20.00')
     await ticket.getByLabel('Note for the kitchen').fill('No chili')
     await ticket.getByRole('button', { name: 'Send to kitchen' }).click()
     await expect(page.getByText(/^Order #\d{4} sent · Table T02$/)).toBeVisible()
     // Its ticket now holds the bill: open, waiting for the kitchen
     await expect(page).toHaveURL(/\/pos\?visit=\d+$/)
     await expect(page.getByText('Serve or cancel the remaining orders first.')).toBeVisible()

     // Saved like a guest's order, by the staff (source waiter), with the note
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'orders',
          where: { 'tenant.slug': { equals: testRestaurant.slug } },
          sort: '-createdAt',
          limit: 1,
          overrideAccess: true,
     })
     expect(docs[0]).toMatchObject({ source: 'waiter', status: 'pending', note: 'No chili' })
     expect(docs[0]?.items?.[0]).toMatchObject({ quantity: 2, unitPrice: 10 })
     expect(docs[0]?.activity?.[0]?.by).toBe(testOwner.name)

     // The kitchen gets it; served, it's charged by card: $20 + 5% + 10% VAT = $23.10
     await serve(page, 'T02')
     await page.goto('/pos')
     // Open tables sit under the Dine-in chip
     await tables.getByRole('link', { name: /^Dine-in/ }).click()
     await page
          .getByRole('dialog', { name: 'Dine-in' })
          .getByRole('link', { name: /Table T02/ })
          .click()
     await expect(page.getByRole('heading', { name: 'Table T02', exact: true })).toBeVisible()
     await page.waitForLoadState('networkidle')
     await page.getByRole('link', { name: 'Charge $23.10' }).click()
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T02' })
     await pay.getByRole('radio', { name: 'Card' }).click()
     await pay.getByRole('button', { name: 'Confirm card · $23.10' }).click()
     await expect(page.getByText(/^Paid · INV-/)).toBeVisible()
     // T02 is free again: only T01 is still open under Dine-in
     await expect(tables.getByRole('link', { name: /^Dine-in\s*1 open/ })).toBeVisible()

     // A table with guests: more dishes go straight onto its ticket
     await openBill(page)
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     const t01 = page.getByRole('region', { name: 'Table T01', exact: true })
     await expect(t01).toContainText('New items')
     await t01.getByRole('button', { name: 'Send to kitchen' }).click()
     await expect(page.getByText(/^Order #\d{4} sent · Table T01$/)).toBeVisible()
     await expect(page.getByText('Serve or cancel the remaining orders first.')).toBeVisible()
})

test('POS: a sale with no table is sent and paid at once, then the kitchen hands it over', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/pos')
     await page.waitForLoadState('networkidle')
     // Nothing chosen: a new sale, no table
     await expect(page.getByRole('heading', { name: 'New sale', exact: true })).toBeVisible()
     await expect(
          page.getByText('No table · its own bill, no service charge, paid first'),
     ).toBeVisible()
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByRole('button', { name: 'Send & charge' }).click()
     // Paid first: held until it's paid, then the kitchen gets it
     await expect(
          page.getByText(/^Order #\d{4} saved · the kitchen gets it once paid$/),
     ).toBeVisible()

     // Straight to Take payment: $10 + VAT 10% = $11.00, no service charge
     const title = page.getByRole('heading', { name: /^Take payment · Takeaway #\d{4}$/ })
     await expect(title).toBeVisible()
     const short = (await title.textContent())!.slice(-4)
     const pay = page.getByRole('dialog', { name: `Take payment · Takeaway #${short}` })
     await expect(pay.getByText(/^Pay first: no table/)).toBeVisible()
     await page.waitForLoadState('networkidle')
     await pay.getByRole('radio', { name: 'KHQR' }).click()
     await pay.getByRole('button', { name: 'Confirm KHQR · $11.00' }).click()
     await expect(page.getByText(/^Paid · INV-/)).toBeVisible()
     // On to the next sale; this one stays under Takeaway until the kitchen hands it over
     await page.getByRole('button', { name: 'Next sale' }).click()
     await expect(page).toHaveURL(/\/pos$/)
     const tables = page.getByRole('navigation', { name: 'Tables' })
     const takeaways = tables.getByRole('link', { name: /^Takeaway\s*\d+ open/ })
     await takeaways.click()
     const entry = page
          .getByRole('dialog', { name: 'Takeaway' })
          .getByRole('link', { name: new RegExp(`Takeaway #${short}`) })
     await expect(entry).toContainText('Paid · in the kitchen')
     await entry.click()
     await expect(
          page.getByText('Paid. It closes by itself once the kitchen marks it served.'),
     ).toBeVisible()
     // One order per sale with no table: no more dishes on it
     await expect(page.getByRole('button', { name: 'Add Fish Amok' })).toBeDisabled()

     // The kitchen: a Takeaway ticket; Served = handed over → Completed, and the visit closes
     await page.goto('/kitchen')
     const ticket = (column: string) =>
          page
               .getByRole('region', { name: column })
               .getByRole('article', { name: `Order #${short} · Takeaway` })
     await ticket('New orders').getByRole('button', { name: 'Accept' }).click()
     await ticket('Preparing').getByRole('button', { name: 'Mark ready' }).click()
     await ticket('Ready to serve').getByRole('button', { name: 'Served' }).click()
     await expect(ticket('Ready to serve')).toHaveCount(0)

     await page.goto('/pos')
     await expect(takeaways).toHaveCount(0)
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'orders',
          where: { 'tenant.slug': { equals: testRestaurant.slug }, number: { like: short } },
          limit: 1,
          overrideAccess: true,
     })
     expect(docs[0]?.status).toBe('completed')
     expect(docs[0]?.paidAt).toBeTruthy()

     // Paid today names it
     await page.getByRole('link', { name: 'Paid today' }).click()
     const paid = page.getByRole('table', { name: 'Paid today' })
     await expect(paid.getByRole('row').nth(1)).toContainText('Takeaway')
     await expect(paid.getByRole('row').nth(1)).toContainText('$11.00')
})

test('Counter service: with the Kitchen Display off, POS orders are served at once and charged straight away', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/pos')
     await expect(page.getByRole('link', { name: 'Kitchen display' })).toBeVisible()

     // Settings → Kitchen & service: off for this branch (a coffee shop)
     await page.goto('/settings/service')
     const kitchen = page.getByRole('switch', { name: 'Send orders to the Kitchen Display' })
     await expect(kitchen).toHaveAttribute('aria-checked', 'true')
     await kitchen.click()
     await expect(page.getByText(/^Off, counter service/)).toBeVisible()
     // Saved the moment it is flipped (no Save button)
     await expect(page.getByText('Saved', { exact: true })).toBeVisible()
     await expect(page.getByRole('link', { name: 'Kitchen display' })).toHaveCount(0)

     // A sale with no table: Charge — paid, and done (nothing waits for a kitchen)
     await page.goto('/pos')
     await page.waitForLoadState('networkidle')
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByRole('button', { name: 'Charge', exact: true }).click()
     const title = page.getByRole('heading', { name: /^Take payment · Takeaway #\d{4}$/ })
     await expect(title).toBeVisible()
     const short = (await title.textContent())!.slice(-4)
     const pay = page.getByRole('dialog', { name: `Take payment · Takeaway #${short}` })
     await page.waitForLoadState('networkidle')
     await pay.getByRole('radio', { name: 'KHQR' }).click()
     await pay.getByRole('button', { name: 'Confirm KHQR · $11.00' }).click()
     await expect(page.getByText(/^Paid · INV-/)).toBeVisible()
     await page.getByRole('button', { name: 'Next sale' }).click()
     await expect(page).toHaveURL(/\/pos(\?eat=\w+)?$/)
     const tables = page.getByRole('navigation', { name: 'Tables' })
     await expect(tables.getByRole('link', { name: `Takeaway #${short}` })).toHaveCount(0)

     // At a table: Add to bill, and its Charge is there at once
     await tables.getByRole('link', { name: 'Table T02 · Free' }).click()
     await expect(page).toHaveURL(/\/pos\?table=\d+$/)
     await expect(page.getByRole('heading', { name: 'Table T02', exact: true })).toBeVisible()
     await page.waitForLoadState('networkidle')
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     const ticket = page.getByRole('region', { name: 'Table T02', exact: true })
     await expect(ticket.getByLabel('Note')).toBeVisible()
     await ticket.getByRole('button', { name: 'Add to bill' }).click()
     await expect(page.getByText(/^Order #\d{4} sent · Table T02$/)).toBeVisible()
     await expect(page.getByRole('link', { name: 'Charge $11.55' })).toBeVisible()

     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'orders',
          where: { 'tenant.slug': { equals: testRestaurant.slug }, number: { like: short } },
          limit: 1,
          overrideAccess: true,
     })
     expect(docs[0]?.status).toBe('completed')
})
