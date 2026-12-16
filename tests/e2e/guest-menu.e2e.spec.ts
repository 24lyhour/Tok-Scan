/**
 * Module 1, step 1: a guest scans a table's QR code → the restaurant's menu for that table,
 * in the guest's language. An old code gets a friendly message; an unknown restaurant a 404.
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
import ExcelJS from 'exceljs'
import { getPayload } from 'payload'

import { SESSION_STALE_HOURS } from '@/modules/ordering/collections/table-sessions/constants'
import { businessDayStart, shiftsFor } from '@/modules/tenancy/rules'
import { relationId } from '@/shared/lib/payload'

import { apiLogin } from '../helpers/api-login'
import { openCashDrawer } from '../helpers/billing'
import {
     createTestRestaurant,
     resetTestOwner,
     testOwner,
     testRestaurant,
} from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

/** The QR code link of the test restaurant's table T01 (createTestRestaurant: key e2ekey01) */
const tableUrl = `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`

/** The business day the served order was filed in (read from the Sales summary) */
let orderDay = ''
/** The test restaurant */
let orgId = 0

test.beforeAll(async () => {
     await resetTestOwner()
     orgId = await createTestRestaurant()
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
     const detail = page.getByRole('dialog', { name: /^ORD-/ })
     await expect(detail.getByText('Fish Amok')).toBeVisible()
     await expect(detail.getByText('We are in a hurry')).toBeVisible()
     await expect(detail.getByText('$22.53')).toBeVisible()

     // A guest's phone, watching the order
     const guest = await browser.newPage()
     await guest.goto(`/r/${testRestaurant.slug}/t/T01/orders?k=e2ekey01`)
     await expect(guest.getByText('Sent — waiting for the kitchen')).toBeVisible()

     for (const [button, staff, guestText] of [
          // Accept = start cooking (decided 2026-11-30): straight to Preparing
          ['Accept', 'Preparing', 'Being prepared'],
          ['Mark ready', 'Ready', 'Ready — on its way to you'],
          ['Mark served', 'Served', 'Served'],
     ] as const) {
          await detail.getByRole('button', { name: button }).click()
          await expect(page.getByText('Order updated').first()).toBeVisible()
          // Accepted after checking it: the panel closes, back to the list (decided 2026-12-04) —
          // open it again from its new tab
          if (button === 'Accept') {
               await expect(detail).toHaveCount(0)
               await page.getByRole('tab', { name: /Preparing\s*1/ }).click()
               await card.click()
          }
          await expect(detail.getByText(staff, { exact: true }).first()).toBeVisible()
          await guest.reload()
          await expect(guest.getByText(guestText, { exact: true })).toBeVisible()
     }
     // Each step is in the activity log, by the owner
     await expect(detail.getByText(/Served · /)).toBeVisible()
     // Accept recorded both steps: accepted and started preparing
     await expect(detail.getByText(/Accepted · /)).toBeVisible()
     await expect(detail.getByText(/Preparing · /)).toBeVisible()
     await expect(detail.getByText(/New · Guest · T01/)).toBeVisible()
     // Served: cooking is over, so it can't be cancelled any more
     await expect(detail.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
     await guest.close()
})

test('the dashboard shows today’s sales: the served order, best sellers, the table in use', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     const kpi = (id: string) => page.locator(`[data-kpi="${id}"]`)

     // The one order so far: 3 × Fish Amok, $22.53 with service + VAT, already served
     await expect(kpi('revenue')).toContainText('Sales (ordered)')
     await expect(kpi('revenue')).toContainText('$22.53')
     // Exactly 1 (not 10, 11 …): the label, then the number with no digit after it
     await expect(kpi('orders')).toContainText(/Total orders\s*1(?!\d)/)
     await expect(kpi('pending')).toContainText('Nothing waiting')
     await expect(kpi('completed')).toContainText("100% of today's orders served")
     await expect(kpi('avgTicket')).toContainText('$22.53')
     await expect(kpi('customers')).toContainText('—')

     const best = page.getByRole('list', { name: 'Best sellers' })
     await expect(best.getByRole('listitem')).toHaveCount(1)
     await expect(best).toContainText('Fish Amok')
     await expect(best).toContainText('3 sold')

     // T01's visit is still open (not closed yet)
     await expect(page.getByText(/^1 of \d+ in use$/)).toBeVisible()
})

test('Dashboard → Analytics: gross to total collected, top products, categories', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     const tabs = page.getByRole('navigation', { name: 'Dashboard', exact: true })
     await expect(tabs.getByRole('link', { name: 'Overview' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     await tabs.getByRole('link', { name: 'Analytics' }).click()
     await expect(page).toHaveURL(/\/dashboard\/analytics$/)
     await expect(tabs.getByRole('link', { name: 'Analytics' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     // Sales Reports keeps the finance tabs only
     await page.goto('/reports')
     await expect(
          page.getByRole('navigation', { name: 'Report' }).getByRole('link', { name: 'Analytics' }),
     ).toHaveCount(0)
     // The old address still works
     await page.goto('/reports/analytics?range=7d')
     await expect(page).toHaveURL(/\/dashboard\/analytics\?range=7d$/)
     // The last 7 days by default
     await expect(page.getByRole('link', { name: '7 days' })).toHaveAttribute(
          'aria-current',
          'page',
     )

     await page.getByRole('link', { name: 'Today', exact: true }).click()
     await expect(page).toHaveURL(/\/dashboard\/analytics\?range=today$/)

     // The served order: 3 × Fish Amok $6.50 = $19.50, + 5% service + 10% VAT = $22.53
     const summary = page.locator('dl[aria-label="Sales summary"]')
     await expect(summary).toContainText(/Gross sales.*\$19\.50/)
     await expect(summary).toContainText(/Net sales\s*\$19\.50/)
     await expect(summary).toContainText(/Service charge\s*\+ \$0\.98/)
     await expect(summary).toContainText(/VAT\s*\+ \$2\.05/)
     await expect(summary).toContainText(/Total collected\s*\$22\.53/)

     await expect(page.locator('[data-kpi="net"]')).toContainText('$19.50')
     await expect(page.locator('[data-kpi="orders"]')).toContainText(/Orders\s*1(?!\d)/)
     await expect(page.locator('[data-kpi="itemsSold"]')).toContainText(/Items sold\s*3(?!\d)/)

     const products = page.getByRole('table', { name: 'Top products' })
     await expect(products.getByRole('row')).toHaveCount(2)
     await expect(products.getByRole('row').nth(1)).toHaveText(/1\s*Fish Amok\s*3\s*\$19\.50/)
     await expect(page.getByRole('list', { name: 'Sales by category' })).toContainText(
          /Khmer Classics\s*\$19\.50 · 100%/,
     )
     // Net sales by hour today, with the peak named
     await expect(page.getByText(/^Peak: .+ · \$19\.50$/)).toBeVisible()

     // Custom days: today only → hour by hour, compared with the day before
     const custom = page.getByRole('form', { name: 'Custom' })
     const today = await custom.getByLabel('To').inputValue()
     await custom.getByLabel('From').fill(today)
     await custom.getByRole('button', { name: 'Custom' }).click()
     await expect(page).toHaveURL(new RegExp(`range=custom&from=${today}&to=${today}$`))
     await expect(page.getByRole('figure', { name: 'Net sales by hour' })).toBeVisible()
     await expect(page.locator('[data-kpi="net"]')).toContainText('$19.50')
     // Nothing sold the day before
     await expect(page.locator('[data-kpi="net"]')).toContainText('Nothing to compare with yet')

     if (process.env.E2E_SCREENSHOTS) {
          await page.goto('/dashboard/analytics?range=7d')
          await page.screenshot({
               path: `${process.env.E2E_SCREENSHOTS}/sales-analytics.png`,
               fullPage: true,
          })
     }
})

test('Sales Reports tabs: Summary, Transactions, By staff, By item, Journal — the same days on each', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     await page.getByRole('link', { name: 'Sales Reports' }).click()
     await expect(page).toHaveURL(/\/reports$/)
     const tabs = page.getByRole('navigation', { name: 'Report' })
     await expect(tabs.getByRole('link', { name: 'Summary' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     // Today's business day by default
     await expect(page.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute(
          'aria-current',
          'page',
     )
     // No shifts set yet: the whole business day is one shift
     await expect(page.getByText('Shifts: All day')).toBeVisible()

     // The served order: 3 × Fish Amok = $19.50, + $0.98 service + $2.05 VAT = $22.53
     const shifts = page.getByRole('table', { name: 'Summary by shift' })
     await expect(shifts.getByRole('row')).toHaveCount(4) // header, All day, day total, total
     await expect(shifts.getByRole('row').nth(1)).toHaveText(
          /^\d{4}-\d{2}-\d{2}All day1\$19\.50\$0\.00\$0\.00\$19\.50\$0\.98\$2\.05\$22\.530\$0\.00$/,
     )
     await expect(shifts.locator('tr[data-style="subtotal"]')).toContainText('Day total')
     orderDay = (await shifts.getByRole('row').nth(1).getByRole('cell').first().textContent()) ?? ''
     await expect(shifts.locator('tr[data-style="total"]')).toHaveText(
          /^Total1\$19\.50\$0\.00\$0\.00\$19\.50\$0\.98\$2\.05\$22\.530\$0\.00$/,
     )
     // Key figures
     await expect(page.locator('[data-kpi="net"]')).toContainText('$19.50')
     await expect(page.locator('[data-kpi="total"]')).toContainText('$22.53')
     await expect(page.locator('[data-kpi="orders"]')).toContainText(/Orders\s*1(?!\d)/)

     // Each tab keeps the days: the report's query rides along
     await tabs.getByRole('link', { name: 'By staff' }).click()
     await expect(page).toHaveURL(new RegExp(`/reports/staff\\?from=${orderDay}&to=${orderDay}$`))
     await expect(
          page.getByRole('table', { name: 'Orders served by staff' }).getByRole('row').nth(1),
     ).toHaveText('E2E Owner1$19.50$22.53')
     await tabs.getByRole('link', { name: 'By item' }).click()
     await expect(
          page.getByRole('table', { name: 'Item sales' }).getByRole('row').nth(1),
     ).toHaveText('Fish AmokKhmer Classics3$19.50')

     // Debit what was collected; credit sales, service charge and VAT (default account codes)
     await tabs.getByRole('link', { name: 'Journal' }).click()
     const journal = page.getByRole('table', { name: 'Journal' })
     await expect(journal).toContainText(/1200Payments clearing\$22\.53Sales/)
     await expect(journal).toContainText(/4000Sales revenue\$19\.50Sales/)
     await expect(journal).toContainText(/4100Service charge income\$0\.98Sales/)
     await expect(journal).toContainText(/2100VAT payable\$2\.05Sales/)
     await expect(journal.locator('tr[data-style="total"]')).toHaveText('Total$22.53$22.53')
     await expect(page.getByText('Balanced: debits = credits')).toBeVisible()

     // Transactions: the order with its status and who served it; totals follow the filters
     await tabs.getByRole('link', { name: /^Transactions\s*1$/ }).click()
     await expect(page).toHaveURL(/\/reports\/transactions\?/)
     const transactions = page.getByRole('table', { name: 'Transactions' })
     await expect(transactions.getByRole('row').nth(1)).toHaveText(
          // Payment: "—" until Billing & Payments records it
          /^ORD-\d{6}-\d{4}.*All dayT01ServedE2E Owner—\$22\.53$/,
     )
     // One page: the pager still shows where the list ends; rows per page can be changed
     await expect(page.getByText('Showing 1–1 of 1')).toBeVisible()
     await expect(
          page.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: '1' }),
     ).toHaveAttribute('aria-current', 'page')
     await page
          .getByRole('navigation', { name: 'Rows per page' })
          .getByRole('link', { name: '10', exact: true })
          .click()
     await expect(page).toHaveURL(/size=10/)
     await expect(
          page
               .getByRole('navigation', { name: 'Rows per page' })
               .getByRole('link', { name: '10', exact: true }),
     ).toHaveAttribute('aria-current', 'true')
     const totals = page.getByRole('definition').filter({ hasText: /^\$22\.53$/ })
     await expect(totals).toHaveCount(1)
     await page.getByRole('link', { name: /^Cancelled/ }).click()
     await expect(page).toHaveURL(/tab=cancelled/)
     await expect(page.getByText('No transactions match these filters.')).toBeVisible()
     // The filter bar's "Clear all" (the report card has one too)
     await page
          .getByRole('group', { name: 'Filters:' })
          .getByRole('link', { name: 'Clear all' })
          .click()
     await page.getByRole('combobox', { name: 'Served by' }).selectOption('E2E Owner')
     await page.getByRole('searchbox', { name: 'Search order, table or staff' }).fill('T01')
     await page.getByRole('button', { name: 'Filter', exact: true }).click()
     await expect(page).toHaveURL(/q=T01&.*staff=E2E\+Owner/)
     await expect(transactions.getByRole('row')).toHaveCount(2)
     // The report's own days stay as they were
     await expect(page.getByRole('link', { name: 'Today', exact: true })).toHaveAttribute(
          'aria-current',
          'page',
     )

     // Yesterday: nothing yet
     await tabs.getByRole('link', { name: 'Summary' }).click()
     await expect(page).toHaveURL(/\/reports\?from=/)
     await page.getByRole('link', { name: 'Yesterday' }).click()
     await expect(page.getByRole('link', { name: 'Yesterday' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     await expect(page.getByText('No orders in these business days.')).toBeVisible()
})

test('Export to Excel: the preview shows each sheet; the .xlsx has the same sheets and numbers', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/reports')
     await page.getByRole('button', { name: 'Export to Excel' }).click()
     const dialog = page.getByRole('dialog', { name: 'Export to Excel' })
     const preview = dialog.getByRole('region', { name: 'Preview' })

     await expect(preview.getByRole('tab', { name: 'Summary by shift' })).toHaveAttribute(
          'aria-selected',
          'true',
     )
     await expect(
          preview
               .getByRole('table', { name: 'Preview: Summary by shift' })
               .locator('tr[data-style="total"]'),
     ).toContainText('$22.53')
     await preview.getByRole('tab', { name: 'Order list' }).click()
     await expect(preview.getByRole('table', { name: 'Preview: Order list' })).toContainText(
          /T01ServedE2E Owner\$19\.50\$0\.98\$2\.05\$22\.53/,
     )

     // Leave the journal out: gone from the preview, then from the file
     await dialog
          .getByRole('group', { name: 'Sheets' })
          .getByRole('button', { name: 'Journal' })
          .click()
     await expect(preview.getByRole('tab', { name: 'Journal' })).toHaveCount(0)
     // No sheet at all: nothing to download
     const others = [
          'Summary by shift',
          'Payment methods',
          'Item sales',
          'Order list',
          'Orders served by staff',
          'Collected by staff',
          'Payments by staff',
          'Staff shifts',
     ]
     for (const name of others) {
          await dialog.getByRole('group', { name: 'Sheets' }).getByRole('button', { name }).click()
     }
     await expect(dialog.getByRole('alert')).toHaveText('Choose at least one sheet.')
     for (const name of others) {
          await dialog.getByRole('group', { name: 'Sheets' }).getByRole('button', { name }).click()
     }
     await expect(preview.getByRole('tab')).toHaveCount(others.length)

     // The choices are kept: a reload brings the dialog back open, the journal still left out
     await page.reload()
     await expect(dialog).toBeVisible()
     await expect(preview.getByRole('tab')).toHaveCount(others.length)
     await expect(preview.getByRole('tab', { name: 'Journal' })).toHaveCount(0)
     await expect(preview.getByRole('tab', { name: 'Order list' })).toHaveAttribute(
          'aria-selected',
          'true',
     )

     if (process.env.E2E_SCREENSHOTS) {
          await page.screenshot({ path: `${process.env.E2E_SCREENSHOTS}/sales-export.png` })
     }

     const [download] = await Promise.all([
          page.waitForEvent('download'),
          dialog.getByRole('link', { name: 'Download .xlsx' }).click(),
     ])
     expect(download.suggestedFilename()).toMatch(
          new RegExp(`^sales-summary_${testRestaurant.slug}_\\d{4}-\\d{2}-\\d{2}\\.xlsx$`),
     )
     const book = new ExcelJS.Workbook()
     await book.xlsx.readFile(await download.path())
     // Excel caps a sheet's name at 31 characters
     expect(book.worksheets.map((w) => w.name)).toEqual(others.map((n) => n.slice(0, 31)))

     const summary = book.getWorksheet('Summary by shift')!
     expect(summary.getCell('A1').value).toBe('Sales summary')
     /** The row whose first cell is `first`, as { column header: value } */
     const rowOf = (sheet: ExcelJS.Worksheet, first: string) => {
          // ExcelJS row values are sparse, 1-based arrays
          let header: unknown[] = []
          let found: unknown[] = []
          sheet.eachRow((row) => {
               const values = row.values as unknown[]
               if (values[1] === 'Business day' || values[1] === 'Item') header = values
               else if (header.length && values[1] === first) found = values
          })
          return Object.fromEntries(
               header.flatMap((name, i) => (name == null ? [] : [[String(name), found[i]]])),
          )
     }
     expect(rowOf(summary, 'Total')).toMatchObject({
          Orders: 1,
          'Gross sales': 19.5,
          'Net sales': 19.5,
          'Service charge': 0.98,
          VAT: 2.05,
          'Total collected': 22.53,
     })
     expect(rowOf(book.getWorksheet('Item sales')!, 'Fish Amok')).toMatchObject({
          Category: 'Khmer Classics',
          Qty: 3,
          'Gross sales': 19.5,
     })
})

test('Settings → Shifts & accounting: three shifts a day; the Sales summary uses them', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/shifts')
     // (the restaurant's slots; the branch's own slots, hidden, have the same note)
     await expect(page.getByText(/No shift in use/).first()).toBeVisible()

     /** Pick a time in a shift's time list, e.g. ('Shift 1 · Starts', '6:00 AM') */
     const pickTime = async (label: string, time: string) => {
          await page.getByRole('button', { name: label }).click()
          await page.getByRole('option', { name: time, exact: true }).click()
     }
     const shifts = [
          { name: 'Morning', starts: '6:00 AM', ends: '2:00 PM' },
          { name: 'Afternoon', starts: '2:00 PM', ends: '10:00 PM' },
          { name: 'Night', starts: '10:00 PM', ends: '6:00 AM' },
     ]
     for (const [i, s] of shifts.entries()) {
          const slot = page.getByRole('group', { name: `Shift ${i + 1}`, exact: true })
          await slot.getByRole('switch', { name: `Shift ${i + 1} · In use` }).click()
          await slot.getByRole('textbox', { name: 'Name' }).fill(s.name)
          await pickTime(`Shift ${i + 1} · Starts`, s.starts)
          await pickTime(`Shift ${i + 1} · Ends`, s.ends)
     }
     await expect(
          page
               .getByRole('group', { name: 'Shift 3', exact: true })
               .getByText('Ends after midnight (next day)'),
     ).toBeVisible()

     // Up to 6 shifts: "Add shift" opens Shift 4, starting where Shift 3 ends; switched off
     // and unnamed, it isn't saved
     await expect(page.getByRole('group', { name: 'Shift 4', exact: true })).toBeHidden()
     await page.getByRole('button', { name: 'Add shift' }).click()
     const fourth = page.getByRole('group', { name: 'Shift 4', exact: true })
     await expect(fourth.getByRole('switch', { name: 'Shift 4 · In use' })).toBeChecked()
     await expect(fourth.getByRole('button', { name: 'Shift 4 · Starts' })).toContainText('6:00 AM')
     await fourth.getByRole('switch', { name: 'Shift 4 · In use' }).click()

     // Overlapping shifts are refused, with the reason
     await pickTime('Shift 2 · Starts', '1:00 PM')
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(page.getByRole('alert').filter({ hasText: 'Shifts overlap' })).toBeVisible()
     await pickTime('Shift 2 · Starts', '2:00 PM')

     await page.getByRole('textbox', { name: 'Sales revenue' }).fill('4010')
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(
          page.getByRole('region', { name: 'Notifications' }).getByText('Changes saved'),
     ).toBeVisible()

     // Kept after a reload
     await page.reload()
     await expect(
          page.getByRole('group', { name: 'Shift 3', exact: true }).getByRole('textbox', {
               name: 'Name',
          }),
     ).toHaveValue('Night')
     await expect(page.getByRole('textbox', { name: 'Sales revenue' })).toHaveValue('4010')

     // The report lists the new shifts and journals with the new code. The order keeps the business
     // day it was filed in ("All day"), even though Morning now starts the day at 06:00.
     await page.goto(`/reports/journal?from=${orderDay}&to=${orderDay}`)
     await expect(
          page.getByText('Shifts: Morning 06:00–14:00 · Afternoon 14:00–22:00 · Night 22:00–06:00'),
     ).toBeVisible()
     await expect(page.getByRole('table', { name: 'Journal' })).toContainText(
          /4010Sales revenue\$19\.50/,
     )

     if (process.env.E2E_SCREENSHOTS) {
          await page.goto(`/reports?from=${orderDay}&to=${orderDay}`)
          await page.screenshot({
               path: `${process.env.E2E_SCREENSHOTS}/sales-summary.png`,
               fullPage: true,
          })
     }
})

/** The guest at T01 sends one Fish Amok (the cart is empty) */
async function guestOrdersOne(page: Page) {
     await page.goto(tableUrl)
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await page.getByRole('button', { name: /View cart · 1 item/ }).click()
     await page.getByRole('button', { name: /Send order · / }).click()
     await page
          .getByRole('alertdialog', { name: 'Send order to the kitchen?' })
          .getByRole('button', { name: 'Send order' })
          .click()
     await expect(page.getByRole('heading', { name: 'Order placed!' })).toBeVisible()
}

/** Staff pick table T01 on the floor plan (the keyboard: → picks the first table) */
async function pickT01(page: Page) {
     await page.goto('/orders')
     await page.waitForLoadState('networkidle')
     const floor = page.getByRole('application', { name: /^Floor plan of / })
     await floor.focus()
     await floor.press('ArrowRight')
     await expect(page.getByText(/^Running bill · /)).toBeVisible()
}

test('Close table only at $0: paying ends the visit, the next guests see none of its orders', async ({
     page,
     browser,
}) => {
     await apiLogin(page, testOwner)
     await pickT01(page)
     // The served order from the test above is the whole running bill — and picking the table
     // opened the tab where its orders are
     await expect(page.getByText('Running bill · $22.53')).toBeVisible()
     await expect(page.getByRole('tab', { name: /^Served/ })).toHaveAttribute(
          'aria-selected',
          'true',
     )
     // Not closable by hand: its served order isn't paid yet (guide p.14 "Close unlocks when
     // balance = $0.00")
     await expect(page.getByRole('button', { name: 'Close table' })).toHaveAttribute(
          'aria-disabled',
          'true',
     )
     await expect(
          page.getByText('Take payment first: the table closes by itself once its bill is paid.'),
     ).toBeVisible()

     // Paying it (cash, into the open drawer) closes the table
     await openCashDrawer(page, '20')
     await pickT01(page)
     await page.getByRole('link', { name: 'Take payment' }).click()
     // The POS ticket: Charge opens Take payment
     await page.waitForLoadState('networkidle')
     await page.getByRole('link', { name: 'Charge $22.53' }).click()
     const cash = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await cash
          .getByRole('group', { name: 'Quick amounts' })
          .getByRole('button', { name: 'Exact' })
          .click()
     await cash.getByRole('button', { name: 'Confirm cash · $22.53' }).click()
     await expect(page.getByText(/^Paid · INV-/)).toBeVisible()
     // Its served order is now Completed
     await page.goto('/orders')
     await expect(page.getByText(/^Running bill · /)).toHaveCount(0)
     await page.getByRole('tab', { name: /All today/ }).click()
     await expect(page.getByText('Completed', { exact: true })).toBeVisible()

     // The next guests: no old orders, no "My orders"
     const guest = await browser.newPage()
     await guest.goto(`/r/${testRestaurant.slug}/t/T01/orders?k=e2ekey01`)
     await expect(guest.getByText('No orders yet.')).toBeVisible()
     await expect(guest.getByText('We are in a hurry')).toHaveCount(0)
     await guest.goto(tableUrl)
     await expect(guest.getByRole('link', { name: /My orders/ })).toHaveCount(0)

     // They order: a new visit with only their order — and it can't be closed while it's waiting
     await guestOrdersOne(guest)
     await expect(guest.getByText('1×')).toBeVisible()
     await expect(guest.getByText('3×')).toHaveCount(0)
     await pickT01(page)
     await expect(page.getByRole('tab', { name: /^New/ })).toHaveAttribute('aria-selected', 'true')
     // Not allowed while it waits: the button says why (and the server refuses too)
     await expect(page.getByRole('button', { name: 'Close table' })).toHaveAttribute(
          'aria-disabled',
          'true',
     )
     await expect(
          page.getByText('Finish or cancel its waiting, cooking and ready orders first.'),
     ).toBeVisible()
     await guest.close()
})

test('a visit is never over by itself while an order is in progress — abandoned for 4 hours, new guests start their own', async ({
     page,
}) => {
     const payload = await getPayload({ config })
     const { docs: open } = await payload.find({
          collection: 'table-sessions',
          where: {
               status: { not_equals: 'closed' },
               'tenant.slug': { equals: testRestaurant.slug },
          },
          overrideAccess: true,
     })
     expect(open).toHaveLength(1)
     const visit = open[0]!
     const { docs: orders } = await payload.find({
          collection: 'orders',
          where: { session: { equals: visit.id } },
          overrideAccess: true,
     })
     // Old enough to be abandoned (over SESSION_STALE_HOURS), yet still today's business day: a
     // visit from an earlier business day is over anyway (decided 2026-12-04), so early in the
     // morning there is no such time — skipped then, not failed
     const [organization, outlet] = await Promise.all([
          payload.findByID({
               collection: 'organizations',
               id: relationId(visit.tenant)!,
               depth: 0,
               overrideAccess: true,
          }),
          payload.findByID({
               collection: 'outlets',
               id: relationId(visit.outlet)!,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     const sinceDayStart =
          Date.now() - businessDayStart(Date.now(), shiftsFor(organization, outlet))
     const staleMs = SESSION_STALE_HOURS * 3600_000
     test.skip(
          sinceDayStart < staleMs + 10 * 60_000,
          `Too early in the business day to make a visit ${SESSION_STALE_HOURS} h old`,
     )
     const ageMs = Math.min(staleMs + 60 * 60_000, sinceDayStart - 5 * 60_000)
     /** Pretend the visit and its orders are that old, untouched since (the adapter keeps the
      *  times as given; Payload's own update would set updatedAt to now) */
     const age = async (status: 'pending' | 'served' | 'cancelled') => {
          const longAgo = new Date(Date.now() - ageMs).toISOString()
          await payload.db.updateOne({
               collection: 'table-sessions',
               id: visit.id,
               data: { startedAt: longAgo },
          })
          for (const o of orders) {
               await payload.db.updateOne({
                    collection: 'orders',
                    id: o.id,
                    data: { status, placedAt: longAgo, updatedAt: longAgo },
               })
          }
     }
     const guestPage = `/r/${testRestaurant.slug}/t/T01/orders?k=e2ekey01`

     // Over 4 hours, but the order is still waiting for the kitchen: the guests are still there
     await age('pending')
     await page.goto(guestPage)
     await expect(page.getByText('Sent — waiting for the kitchen')).toBeVisible()

     // Over 4 hours with everything served and nothing since: abandoned — new guests see nothing of it…
     await age('served')
     await page.goto(guestPage)
     await expect(page.getByText('No orders yet.')).toBeVisible()
     // …and their first order starts their own visit. The old one still has a bill to pay: it
     // stays open for the POS, its dish still Served — closing it would mark it paid (Completed)
     await guestOrdersOne(page)
     const kept = await payload.findByID({
          collection: 'table-sessions',
          id: visit.id,
          overrideAccess: true,
     })
     expect(kept.status).not.toBe('closed')
     const unpaid = await payload.findByID({
          collection: 'orders',
          id: orders[0]!.id,
          overrideAccess: true,
     })
     expect(unpaid.status).toBe('served')
     const { totalDocs: openNow } = await payload.count({
          collection: 'table-sessions',
          where: {
               status: { not_equals: 'closed' },
               'tenant.slug': { equals: testRestaurant.slug },
          },
          overrideAccess: true,
     })
     expect(openNow).toBe(2)

     // Abandoned with nothing left to pay (its dish cancelled): the next order closes it by itself
     await age('cancelled')
     await guestOrdersOne(page)
     const after = await payload.findByID({
          collection: 'table-sessions',
          id: visit.id,
          overrideAccess: true,
     })
     expect(after.status).toBe('closed')
     expect(after.closedAt).toBeTruthy()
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

test('the category chips: the tapped category is filled, and it follows the scroll', async ({
     page,
}) => {
     // A second category with enough dishes to scroll
     const payload = await getPayload({ config })
     const drinks = await payload.create({
          collection: 'categories',
          data: { tenant: orgId, name: { en: 'Drinks' } },
          overrideAccess: true,
     })
     for (const name of ['Iced Coffee', 'Fresh Coconut', 'Lime Juice', 'Iced Tea', 'Soda']) {
          await payload.create({
               collection: 'products',
               data: {
                    tenant: orgId,
                    category: drinks.id,
                    name: { en: name },
                    price: 2,
                    status: 'active',
               },
               overrideAccess: true,
          })
     }
     await page.setViewportSize({ width: 390, height: 600 })
     await page.goto(tableUrl)
     const chips = page.getByRole('navigation', { name: 'Menu categories' })
     await expect(chips.getByRole('link', { name: 'Khmer Classics' })).toHaveAttribute(
          'aria-current',
          'true',
     )
     await chips.getByRole('link', { name: 'Drinks' }).click()
     await expect(chips.getByRole('link', { name: 'Drinks' })).toHaveAttribute(
          'aria-current',
          'true',
     )
     await expect(chips.getByRole('link', { name: 'Khmer Classics' })).not.toHaveAttribute(
          'aria-current',
          'true',
     )
     // Still Drinks once the scroll has settled
     await page.waitForTimeout(1200)
     await expect(chips.getByRole('link', { name: 'Drinks' })).toHaveAttribute(
          'aria-current',
          'true',
     )

     // Back to the top: Khmer Classics again
     await page.evaluate(() => window.scrollTo(0, 0))
     await expect(chips.getByRole('link', { name: 'Khmer Classics' })).toHaveAttribute(
          'aria-current',
          'true',
     )
})
