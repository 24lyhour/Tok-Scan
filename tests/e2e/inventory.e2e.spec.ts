/**
 * Inventory (docs/modules/17-inventory.md): the owner lists stock items — counted in a base unit,
 * bought in a buying unit, with a starting cost — edits and archives them, sets up the branch's
 * stock locations, adjusts stock (opening, waste, a count: on hand and the ledger follow), gives a
 * dish its recipe (its cost and margin), receives goods (stock and average cost follow) and reads
 * the whole ledger with its filters.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

let orgId: number

test.beforeAll(async () => {
     await resetTestOwner()
     orgId = await createTestRestaurant()
})

test('Groups: the usual ones in one tap, then your own — add, rename, delete', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/inventory/groups')
     await expect(page.getByText(/No groups yet/)).toBeVisible()
     await page.getByRole('button', { name: 'Add the usual groups' }).click()
     const groups = page.getByRole('table', { name: 'Stock groups' })
     await expect(groups.getByRole('row', { name: /Dry goods/ })).toContainText('ទំនិញស្ងួត')
     await expect(groups.getByRole('row')).toHaveCount(8)

     // Your own group, in three languages, then renamed
     await page.getByRole('button', { name: 'Add group' }).click()
     const add = page.getByRole('dialog', { name: 'Add group' })
     await add.getByLabel('Name (English)').fill('Sauces')
     await add.getByLabel('Name (Khmer)').fill('ទឹកជ្រលក់')
     await add.getByLabel('Order').fill('9')
     await add.getByRole('button', { name: 'Save' }).click()
     await expect(add).toBeHidden()
     await groups.getByRole('button', { name: 'Rename · Sauces' }).click()
     const edit = page.getByRole('dialog', { name: 'Rename group' })
     await edit.getByLabel('Name (English)').fill('Sauces & spices')
     await edit.getByRole('button', { name: 'Save' }).click()
     await expect(edit).toBeHidden()
     const sauces = groups.getByRole('row', { name: /Sauces & spices/ })
     await expect(sauces).toContainText('0 items')

     // An empty group can be deleted
     await sauces.getByRole('button', { name: 'Delete · Sauces & spices' }).click()
     await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
     await expect(sauces).toHaveCount(0)
})

test('Stock items: add with a buying unit and cost, edit, archive', async ({ page }) => {
     await apiLogin(page, testOwner)
     // The sidebar's Inventory opens its first tab, Products (portions left and sold)
     await page.goto('/inventory')
     await expect(page).toHaveURL(/\/inventory\/products$/)
     await page
          .getByRole('navigation', { name: 'Inventory' })
          .getByRole('link', { name: 'Items' })
          .click()
     await expect(page).toHaveURL(/\/inventory\/items$/)
     const tabs = page.getByRole('navigation', { name: 'Inventory' })
     await expect(tabs.getByRole('link', { name: 'Items' })).toHaveAttribute('aria-current', 'page')
     await expect(page.getByText(/No stock items yet/)).toBeVisible()

     // A 25 kg sack of rice for $30, low at 5 kg
     await page.getByRole('button', { name: 'Add stock item' }).click()
     const add = page.getByRole('dialog', { name: 'Add stock item' })
     await add.getByLabel('Name (English)').fill('Jasmine rice')
     await add.getByLabel('Name (Khmer)').fill('អង្ករម្លិះ')
     await add.getByLabel('Group').selectOption({ label: 'Dry goods' })
     await add.getByLabel('Counted in').selectOption('g')
     await add.getByLabel('Bought as').fill('sack 25 kg')
     await add.getByLabel('How many g in one').fill('25000')
     await add.getByLabel('Cost per sack 25 kg (USD)').fill('30')
     await add.getByLabel('Low stock at (g)').fill('5000')
     await add.getByRole('button', { name: 'Save' }).click()
     await expect(add).toBeHidden()

     const items = page.getByRole('table', { name: 'Stock items' })
     const rice = items.getByRole('row', { name: /Jasmine rice/ })
     await expect(rice).toContainText('Dry goods')
     await expect(rice).toContainText('sack 25 kg (25,000 g)')
     await expect(rice).toContainText('$30.00 / sack 25 kg')
     await expect(rice).toContainText('5,000 g')
     // The group's tab counts it
     await expect(page.getByRole('link', { name: /^Dry goods/ })).toContainText('1')

     // A group with items can't be deleted
     await page.goto('/inventory/groups')
     const dry = page
          .getByRole('table', { name: 'Stock groups' })
          .getByRole('row', { name: /Dry goods/ })
     await expect(dry).toContainText('1 item')
     await dry.getByRole('button', { name: 'Delete · Dry goods' }).click()
     const refuse = page.getByRole('alertdialog')
     await expect(refuse).toContainText('Items are still in this group')
     await expect(refuse.getByRole('button', { name: 'Delete' })).toHaveCount(0)
     await refuse.getByRole('button', { name: 'Cancel' }).click()
     await page.goto('/inventory/items')

     // Edit: a new name, the cost left empty keeps it
     await rice.getByRole('button', { name: 'Edit · Jasmine rice' }).click()
     const edit = page.getByRole('dialog', { name: 'Edit stock item' })
     await expect(edit.getByLabel('Name (English)')).toHaveValue('Jasmine rice')
     await edit.getByLabel('Name (English)').fill('Jasmine rice A1')
     await edit.getByRole('button', { name: 'Save' }).click()
     await expect(edit).toBeHidden()
     const riceA1 = items.getByRole('row', { name: /Jasmine rice A1/ })
     await expect(riceA1).toContainText('$30.00 / sack 25 kg')

     // Archive: gone from the list
     await riceA1.getByRole('button', { name: 'Archive · Jasmine rice A1' }).click()
     const confirm = page.getByRole('alertdialog', { name: 'Archive “Jasmine rice A1”?' })
     await confirm.getByRole('button', { name: 'Archive' }).click()
     await expect(confirm).toBeHidden()
     await expect(page.getByText('Jasmine rice A1', { exact: true })).toBeHidden()
     await expect(page.getByText(/No stock items yet/)).toBeVisible()
})

test('Stock locations: the usual two, then a bar that takes the sales', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/inventory/locations')
     const tabs = page.getByRole('navigation', { name: 'Inventory' })
     await expect(tabs.getByRole('link', { name: 'Locations' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     await page.getByRole('button', { name: 'Add Store room and Kitchen' }).click()
     await expect(page.getByRole('row', { name: /^Store room/ })).toBeVisible()
     const kitchen = page.getByRole('row', { name: /^Kitchen/ })
     await expect(kitchen.getByText('Sold dishes take stock from here')).toBeVisible()

     // A bar as the sales location: the kitchen loses it (one per branch)
     await page.getByRole('button', { name: 'Add location' }).click()
     const add = page.getByRole('dialog', { name: 'Add stock location' })
     await add.getByLabel('Name').fill('Bar')
     await add.getByLabel('Kind').selectOption('bar')
     await add.getByRole('switch', { name: 'Sold dishes take stock from here' }).click()
     await add.getByRole('button', { name: 'Save' }).click()
     await expect(add).toBeHidden()
     const bar = page.getByRole('row', { name: /^Bar/ })
     await expect(bar.getByText('Sold dishes take stock from here')).toBeVisible()
     await expect(kitchen.getByText('Sold dishes take stock from here')).toHaveCount(0)
})

test('Stock: opening stock, waste, a count — on hand and the ledger follow', async ({ page }) => {
     // Coconut milk, counted in ml, $0.003 a ml, low at 2 L (the locations come from the test above)
     const payload = await getPayload({ config })
     await payload.create({
          collection: 'stock-items',
          data: {
               tenant: orgId,
               name: { en: 'Coconut milk' },
               baseUnit: 'ml',
               buyFactor: 1,
               averageCost: 0.003,
               minLevel: 2000,
          },
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/inventory/stock')
     const table = page.getByRole('table', { name: 'Stock on hand per location' })
     const row = table.getByRole('row', { name: /Coconut milk/ })
     await expect(row).toContainText('0 ml')

     const adjust = async (mode: string, quantity: string, reason: string) => {
          await row.getByRole('button', { name: 'Adjust stock · Coconut milk' }).click()
          const dialog = page.getByRole('dialog', { name: 'Adjust stock' })
          await dialog.getByLabel('Location').selectOption({ label: 'Kitchen' })
          await dialog.getByLabel('What happened').selectOption(mode)
          await dialog.getByLabel(/^(Quantity|Counted) \(ml\)/).fill(quantity)
          await dialog.getByLabel('Reason').fill(reason)
          await dialog.getByRole('button', { name: 'Save' }).click()
          await expect(dialog).toBeHidden()
     }

     // 5 L opening stock in the kitchen
     await adjust('add', '5000', 'Opening stock')
     await expect(row).toContainText('5,000 ml')
     const ledger = page.getByRole('region', { name: 'Latest movements' })
     await expect(ledger.getByText('Opening stock').first()).toBeVisible()
     await expect(ledger).toContainText('+5,000 ml')

     // 200 ml spoiled → 4,800
     await adjust('waste', '200', 'Expired')
     await expect(row).toContainText('4,800 ml')
     await expect(ledger).toContainText('-200 ml')

     // Counted 1,500: the difference is recorded (-3,300), and it is now low
     await adjust('count', '1500', 'Weekly count')
     await expect(row).toContainText('1,500 ml')
     await expect(row).toContainText('Low')
     await expect(ledger).toContainText('-3,300 ml')
     // Value: 1,500 ml × $0.003
     await expect(row).toContainText('$4.50')
})

test('Recipes: a dish uses stock items — its cost and margin', async ({ page }) => {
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
               price: 6.5,
               status: 'active',
          },
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/inventory/recipes')
     const dish = page.getByRole('row', { name: /Fish Amok/ })
     await expect(dish).toContainText('No recipe yet')

     // 100 ml coconut milk ($0.003 a ml) → cost $0.30, margin $6.20
     await dish.getByRole('button', { name: 'Set recipe · Fish Amok' }).click()
     const dialog = page.getByRole('dialog', { name: 'Recipe · Fish Amok' })
     await dialog
          .getByLabel('Ingredient 1', { exact: true })
          .selectOption({ label: 'Coconut milk' })
     await dialog.getByLabel('Quantity of ingredient 1').fill('100')
     await expect(dialog).toContainText('$0.30')
     await dialog.getByRole('button', { name: 'Save recipe' }).click()
     await expect(dialog).toBeHidden()

     await expect(dish).toContainText('Coconut milk 100 ml')
     await expect(dish).toContainText('$6.50')
     await expect(dish).toContainText('$0.30')
     await expect(dish).toContainText('$6.20 · 95.4%')
     await expect(page.getByRole('link', { name: /^With recipe/ })).toContainText('1')
     await expect(dish.getByRole('button', { name: 'Edit recipe · Fish Amok' })).toBeVisible()
})

test('Receive goods: stock goes up, the average cost follows, a GRN number', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/inventory/receipts')
     await expect(page.getByText('No goods received yet.')).toBeVisible()

     // 1,000 ml of coconut milk at $0.005 a ml into the store room
     await page.getByRole('button', { name: 'Receive goods' }).click()
     const dialog = page.getByRole('dialog', { name: 'Receive goods' })
     await dialog.getByLabel('Into').selectOption({ label: 'Store room' })
     await dialog.getByLabel('Supplier', { exact: true }).fill('Lucky Market')
     await dialog.getByLabel('Item 1', { exact: true }).selectOption({ label: 'Coconut milk' })
     await dialog.getByLabel('How many (ml)').fill('1000')
     await dialog.getByLabel('Cost per ml (USD)').fill('0.005')
     await expect(dialog.getByText('Total')).toBeVisible()
     await dialog.getByRole('button', { name: 'Receive', exact: true }).click()
     await expect(dialog).toBeHidden()

     const receipt = page.getByRole('row', { name: /GRN-/ }).first()
     await expect(receipt).toContainText(/GRN-[A-Z0-9]+-\d{4}-00001/)
     await expect(receipt).toContainText('Lucky Market')
     await expect(receipt).toContainText('$5.00')
     // The totals row follows what is shown: one delivery, $5.00
     const receiptTotals = page.getByTestId('table-totals')
     await expect(receiptTotals).toContainText('Total · 1 deliveries')
     await expect(receiptTotals).toContainText('$5.00')

     // Stock: 1,500 ml in the kitchen + 1,000 in the store room; average cost
     // (1,500 × $0.003 + 1,000 × $0.005) ÷ 2,500 = $0.0038 → value $9.50
     await page.goto('/inventory/stock')
     const row = page
          .getByRole('table', { name: 'Stock on hand per location' })
          .getByRole('row', { name: /Coconut milk/ })
     await expect(row).toContainText('2,500 ml')
     await expect(row).toContainText('$9.50')
     await expect(row).not.toContainText('Low')
     // The totals row: the value of the rows shown
     const stockTotals = page.getByTestId('table-totals')
     await expect(stockTotals).toContainText('Value · 1 items')
     await expect(stockTotals).toContainText('$9.50')
     // One outlet: no "All outlets" switch
     await expect(page.getByTestId('outlet-scope')).toHaveCount(0)
})

test('Movements: the whole ledger, tabs by kind with counts', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/inventory/movements')
     const ledger = page.getByRole('table', { name: 'Stock movements' })
     const lines = ledger.locator('tbody tr')
     const totals = page.getByTestId('table-totals')
     // Opening, waste, the count and the delivery
     await expect(lines).toHaveCount(4)
     await expect(page.getByRole('link', { name: /^All/ })).toContainText('4')
     // Value per line (± quantity × cost) and in all: 15.00 − 0.60 − 9.90 + 5.00 = the stock's $9.50
     await expect(ledger.getByRole('columnheader', { name: 'Value' })).toBeVisible()
     await expect(totals).toContainText('Total · 4 lines')
     await expect(totals).toContainText('$9.50')
     // Quantities only add up for one item (one unit)
     await expect(totals).not.toContainText('ml')
     await page.getByLabel('Item', { exact: true }).selectOption({ label: 'Coconut milk' })
     await expect(page).toHaveURL(/item=\d+/)
     await expect(totals).toContainText('+2,500 ml')
     await page.goto('/inventory/movements')

     await page.getByRole('link', { name: /^Received/ }).click()
     await expect(page).toHaveURL(/tab=receive/)
     await expect(lines).toHaveCount(1)
     await expect(totals).toContainText('$5.00')
     await expect(ledger.getByRole('row', { name: /Coconut milk/ })).toContainText('+1,000 ml')

     await page.getByRole('link', { name: /^Waste/ }).click()
     await expect(page).toHaveURL(/tab=waste/)
     await expect(ledger.getByRole('row', { name: /Coconut milk/ })).toContainText('-200 ml')
     // What waste cost: 200 ml × $0.003
     await expect(totals).toContainText('-$0.60')
})

test('Products: portions left per dish from the sales location, and what runs out first', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/inventory/products')
     await expect(
          page
               .getByRole('navigation', { name: 'Inventory' })
               .getByRole('link', { name: 'Products' }),
     ).toHaveAttribute('aria-current', 'page')
     await expect(page.getByText(/from what is in Bar/)).toBeVisible()
     const table = page.getByRole('table', { name: 'Portions left per dish' })
     // The bar sells but holds no coconut milk yet: Fish Amok (100 ml a portion) is out
     const dish = table.getByRole('row', { name: /Fish Amok/ })
     await expect(dish).toContainText('Out')
     await expect(dish).toContainText('Coconut milk (0 ml left)')
     await expect(page.getByRole('link', { name: /^Out/ })).toContainText('1')
     // Sold (stock out from the POS and the QR menu): nothing served yet; today or 7 days
     await expect(table.getByRole('columnheader', { name: 'Sold today' })).toBeVisible()
     await expect(page.getByTestId('table-totals')).toContainText('Total · 1 dishes')
     await page.getByTestId('sold-period').getByRole('link', { name: 'Last 7 days' }).click()
     await expect(page).toHaveURL(/sold=week/)
     await expect(table.getByRole('columnheader', { name: 'Sold · 7 days' })).toBeVisible()

     // 550 ml into the bar → 5 whole portions
     await page.goto('/inventory/stock')
     await page
          .getByRole('table', { name: 'Stock on hand per location' })
          .getByRole('row', { name: /Coconut milk/ })
          .getByRole('button', { name: 'Adjust stock · Coconut milk' })
          .click()
     const dialog = page.getByRole('dialog', { name: 'Adjust stock' })
     await dialog.getByLabel('Location').selectOption({ label: 'Bar' })
     await dialog.getByLabel('What happened').selectOption('add')
     await dialog.getByLabel(/^Quantity \(ml\)/).fill('550')
     await dialog.getByLabel('Reason').fill('For the bar')
     await dialog.getByRole('button', { name: 'Save' }).click()
     await expect(dialog).toBeHidden()

     await page.goto('/inventory/products')
     await expect(dish).not.toContainText('Out')
     await expect(dish).toContainText('5')
     await expect(dish).toContainText('Coconut milk (550 ml left)')
})

test('Transfers: move stock from the kitchen to the bar — at once inside one branch', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/inventory/transfers')
     await expect(
          page
               .getByRole('navigation', { name: 'Inventory' })
               .getByRole('link', { name: 'Transfers' }),
     ).toHaveAttribute('aria-current', 'page')
     await expect(page.getByText('No transfers yet.')).toBeVisible()

     await page.getByRole('button', { name: 'New transfer' }).click()
     const dialog = page.getByRole('dialog', { name: 'New transfer' })
     await dialog.getByLabel('From').selectOption({ label: 'Kitchen' })
     await dialog.getByLabel('To').selectOption({ label: 'Bar' })
     await expect(dialog).toContainText('Inside this branch the stock moves at once.')
     await dialog.getByLabel('Item 1', { exact: true }).selectOption({ label: 'Coconut milk' })
     // What the kitchen has (1,500 ml after the earlier steps)
     await expect(dialog).toContainText('1,500 ml in Kitchen')
     await dialog.getByLabel('Quantity of item 1').fill('300')
     await dialog.getByLabel('Note').fill('Bar top-up')
     await dialog.getByRole('button', { name: 'Send' }).click()
     await expect(dialog).toBeHidden()

     const row = page.getByRole('row', { name: /TRF-/ })
     await expect(row).toContainText('Kitchen → Bar')
     await expect(row).toContainText('Coconut milk 300 ml')
     await expect(row).toContainText('Received')
     await expect(row).toContainText('Bar top-up')
     await expect(page.getByRole('link', { name: /^Done/ })).toContainText('1')

     // Stock follows: kitchen 1,200 ml, bar 850 ml; the ledger names the transfer
     await page.goto('/inventory/stock')
     const stock = page
          .getByRole('table', { name: 'Stock on hand per location' })
          .getByRole('row', { name: /Coconut milk/ })
     await expect(stock).toContainText('1,200 ml')
     await expect(stock).toContainText('850 ml')
     await page.goto('/inventory/movements?tab=transfer_in')
     await expect(
          page
               .getByRole('table', { name: 'Stock movements' })
               .getByRole('row', { name: /Coconut milk/ }),
     ).toContainText('+300 ml')
})

test('Stock at every outlet: one column per outlet, its total and value', async ({ page }) => {
     // A second outlet that doesn't keep coconut milk (Available in: it came after the item)
     const payload = await getPayload({ config })
     const {
          docs: [main],
     } = await payload.find({
          collection: 'outlets',
          where: { tenant: { equals: orgId } },
          sort: 'createdAt',
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const org = await payload.findByID({
          collection: 'organizations',
          id: orgId,
          depth: 0,
          overrideAccess: true,
     })
     const setPlan = (plan: typeof org.plan, status: typeof org.status) =>
          payload.update({
               collection: 'organizations',
               id: orgId,
               data: { plan, status },
               overrideAccess: true,
          })
     await setPlan('growth', 'active')
     const riverside = await payload.create({
          collection: 'outlets',
          data: { tenant: orgId, name: 'Riverside' },
          overrideAccess: true,
     })
     try {
          await apiLogin(page, testOwner)
          await page.goto('/inventory/stock')
          const scope = page.getByTestId('outlet-scope')
          await scope.getByRole('link', { name: 'All outlets' }).click()
          await expect(page).toHaveURL(/outlets=all/)
          const table = page.getByRole('table', { name: 'Stock on hand per outlet' })
          await expect(table.getByRole('columnheader', { name: main!.name })).toBeVisible()
          await expect(table.getByRole('columnheader', { name: 'Riverside' })).toBeVisible()
          // Kitchen 1,200 + store room 1,000 + bar 850 = 3,050 ml at the first outlet; none kept
          // at Riverside; value 3,050 × $0.0038
          const row = table.getByRole('row', { name: /Coconut milk/ })
          await expect(row).toContainText('3,050 ml')
          await expect(row.getByTitle('Not kept at Riverside')).toBeVisible()
          await expect(row).toContainText('$11.59')
          await expect(page.getByTestId('table-totals')).toContainText('$11.59')
          // Read only (adjusting is done in the outlet), and the tabs keep the view
          await expect(row.getByRole('button', { name: /Adjust stock/ })).toHaveCount(0)
          await page.getByRole('link', { name: /^Low/ }).click()
          await expect(page).toHaveURL(/\?tab=low&outlets=all$/)
          await scope.getByRole('link', { name: /^This outlet/ }).click()
          await expect(page).toHaveURL(/\/inventory\/stock\?tab=low$/)
     } finally {
          await payload.delete({ collection: 'outlets', id: riverside.id, overrideAccess: true })
          await setPlan(org.plan, org.status)
     }
})

test('Roles: a cook counts and receives stock but can’t move it; a cashier can’t open Inventory', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/staff')
     for (const [name, role, pin] of [
          ['Cook Sokha', 'Kitchen', '5678'],
          ['Cashier Vanna', 'Cashier', '2468'],
     ]) {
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
     const signIn = async (pin: string) => {
          for (const digit of pin) {
               await page.getByRole('button', { name: digit, exact: true }).click()
          }
          await expect(page).toHaveURL(/\/my-shift/)
     }

     // The cook: Inventory in the sidebar; stock and receiving, no new transfer
     await signIn('5678')
     await expect(page.getByRole('link', { name: 'Inventory' })).toBeVisible()
     await page.goto('/inventory/stock')
     await expect(page.getByRole('button', { name: 'Adjust stock', exact: true })).toBeVisible()
     await page.goto('/inventory/receipts')
     await expect(page.getByRole('button', { name: 'Receive goods', exact: true })).toBeVisible()
     await page.goto('/inventory/transfers')
     await expect(page.getByRole('table', { name: 'Transfers' })).toBeVisible()
     await expect(page.getByRole('button', { name: 'New transfer', exact: true })).toHaveCount(0)

     // The cashier: no Inventory at all
     await page.getByRole('button', { name: 'Switch staff' }).click()
     await signIn('2468')
     await expect(page.getByRole('link', { name: 'Inventory' })).toHaveCount(0)
     await page.goto('/inventory/stock')
     await expect(
          page.getByText('Your role can’t open Inventory. Ask the owner or a manager.'),
     ).toBeVisible()
     await expect(page.getByRole('button', { name: 'Adjust stock', exact: true })).toHaveCount(0)
})
