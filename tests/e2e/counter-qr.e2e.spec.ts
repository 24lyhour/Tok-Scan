/**
 * The counter's customer display and KHQR through ABA PayWay (docs/modules/04-payments.md §4b).
 * The POS is a till with a code; its customer display shows the order as the cashier rings it up,
 * the total, ABA's QR while the payment waits, then "Thank you" — on this computer's second screen
 * (a window in the same browser) and on a tablet (another device: here another browser context,
 * paired with `/display?till=CODE`). ABA is the dev server's fake bank (`ABA_FAKE=1`, "Simulate
 * payment").
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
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

const tableUrl = `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`

/** Watches a display: did this part of it go away, even for a moment, since? */
const watchLost = (display: Page, selector: string) =>
     display.evaluate((sel) => {
          const w = window as unknown as { lost: boolean }
          w.lost = false
          new MutationObserver(() => {
               if (!document.querySelector(sel)) w.lost = true
          }).observe(document.body, { childList: true, subtree: true, characterData: true })
     }, selector)
const lost = (display: Page) =>
     display.evaluate(() => (window as unknown as { lost: boolean }).lost)
const ORDER = 'section[aria-labelledby="display-ticket"]'
const QR = '[role="img"][aria-label="Scan to pay"]'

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
     // ABA PayWay on (the dev server's fake bank answers instead of ABA)
     await payload.create({
          collection: 'payment-methods',
          data: {
               tenant: orgId,
               provider: 'aba_payway',
               merchantId: 'ec000002',
               apiKey: 'test-api-key',
               sandbox: true,
               active: true,
          },
          overrideAccess: true,
     })
})

test('Customer display: the order live, ABA QR, paid — on the second screen and a tablet', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await guest.close()

     await apiLogin(page, testOwner)
     await serve(page)

     // The POS: a new sale; this device's till code
     await page.goto('/pos?eat=takeaway')
     await page.getByRole('button', { name: 'Customer display' }).click()
     const pair = page.getByRole('dialog', { name: 'Customer display' })
     const till = (await pair.getByText(/^This till: [A-Z0-9]{6}$/).textContent())!.slice(-6)
     await expect(
          pair.getByRole('button', { name: /Second screen on this computer/ }),
     ).toBeVisible()
     await expect(pair.getByRole('img', { name: 'A tablet facing the customer' })).toBeVisible()
     await pair.getByRole('button', { name: 'Close' }).click()

     // The second screen (same browser) and a tablet (another device), both on this till
     const screen = await page.context().newPage()
     await screen.goto(`/display?till=${till}`)
     const tabletContext = await browser.newContext()
     const tablet = await tabletContext.newPage()
     await apiLogin(tablet, testOwner)
     await tablet.goto(`/display?till=${till}`)
     for (const display of [screen, tablet]) {
          await expect(display.getByRole('heading', { name: 'Welcome' })).toBeVisible()
     }

     // Ringing up: each dish shows at once, the total beside it (takeaway: VAT, no service)
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     for (const display of [screen, tablet]) {
          const order = display.getByRole('region', { name: 'Your order' })
          await expect(order.getByText('Fish Amok')).toBeVisible()
          await expect(order.getByText('New sale · 1 item')).toBeVisible()
          await expect(display.getByRole('complementary', { name: 'Total' })).toContainText(
               '$11.00',
          )
     }

     // The POS reloads: the cart is kept on this device — the displays keep the order, never a flash
     await watchLost(screen, ORDER)
     await page.reload()
     await expect(page.getByRole('button', { name: 'Add Fish Amok' })).toBeVisible()
     await page.waitForTimeout(1000)
     await expect(
          screen.getByRole('region', { name: 'Your order' }).getByText('Fish Amok'),
     ).toBeVisible()
     expect(await lost(screen)).toBe(false)

     // The table's bill: its dishes and total (service charge + VAT)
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
     await page.goto(`/pos?visit=${docs[0]!.id}`)
     for (const display of [screen, tablet]) {
          await expect(display.getByText('Table T01 · 1 item')).toBeVisible()
          await expect(display.getByRole('complementary', { name: 'Total' })).toContainText(
               '$11.55',
          )
     }

     // Charge → KHQR: ABA's QR instead of "Confirm KHQR", here and on the displays
     await page.goto(`/pos?visit=${docs[0]!.id}&pay=1`)
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await pay.getByRole('radio', { name: 'KHQR' }).click()
     await expect(pay.getByRole('button', { name: /^Confirm KHQR/ })).toHaveCount(0)
     await pay.getByRole('button', { name: 'Show ABA QR · $11.55' }).click()
     await expect(pay.getByRole('img', { name: 'Scan to pay' })).toBeVisible()
     for (const display of [screen, tablet]) {
          await expect(display.getByRole('img', { name: 'Scan to pay' })).toBeVisible()
          await expect(display.getByText('Fish Amok')).toBeVisible()
     }

     // The POS reloads while the QR waits: the same QR comes back, and the displays keep showing
     // it meanwhile (never back to the total)
     await watchLost(screen, QR)
     await page.reload()
     await expect(pay.getByRole('img', { name: 'Scan to pay' })).toBeVisible()
     await expect(pay.getByRole('button', { name: /^Show ABA QR/ })).toHaveCount(0)
     for (const display of [screen, tablet]) {
          await expect(display.getByRole('img', { name: 'Scan to pay' })).toBeVisible()
     }
     expect(await lost(screen)).toBe(false)

     // ABA confirms → paid on the POS (the invoice), "Thank you" on the displays
     await pay.getByRole('button', { name: 'Simulate payment' }).click()
     await expect(page.getByText(/^Paid · INV-E2EBST-\d{4}-\d{5}$/)).toBeVisible()
     for (const display of [screen, tablet]) {
          await expect(display.getByRole('heading', { name: 'Thank you!' })).toBeVisible()
          await expect(display.getByText('Payment received · $11.55')).toBeVisible()
     }
     await tabletContext.close()
})

test('Customer display: one till each, Cancel QR, paid by card, next sale', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await guest.close()
     await apiLogin(page, testOwner)
     await serve(page)

     // Till A: this POS, its display on the second screen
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
     const visit = docs[0]!.id
     await page.goto(`/pos?visit=${visit}`)
     // This device's till code (made once the POS is up)
     await expect
          .poll(() => page.evaluate(() => localStorage.getItem('tok-scan:till')))
          .toMatch(/^[A-Z0-9]{6}$/)
     const tillA = await page.evaluate(() => localStorage.getItem('tok-scan:till'))
     const screen = await page.context().newPage()
     await screen.goto(`/display?till=${tillA}`)
     await expect(screen.getByText('Table T01 · 1 item')).toBeVisible()

     // Till B: another POS of the branch (another device) rings up a new sale — not on A's display;
     // a display with no till follows the till that changed last (B)
     const other = await browser.newContext()
     const posB = await other.newPage()
     await apiLogin(posB, testOwner)
     await posB.goto('/pos?eat=takeaway')
     await posB.getByRole('button', { name: 'Add Fish Amok' }).click()
     const anyTill = await other.newPage()
     await anyTill.goto('/display')
     await expect(anyTill.getByText('New sale · 1 item')).toBeVisible()
     await screen.waitForTimeout(2500)
     await expect(screen.getByText('Table T01 · 1 item')).toBeVisible()
     await expect(screen.getByText('New sale · 1 item')).toHaveCount(0)
     await other.close()

     // A shows ABA's QR, then cancels it: the display goes back to the total
     await page.goto(`/pos?visit=${visit}&pay=1`)
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await pay.getByRole('radio', { name: 'KHQR' }).click()
     await pay.getByRole('button', { name: 'Show ABA QR · $11.55' }).click()
     await expect(screen.getByRole('img', { name: 'Scan to pay' })).toBeVisible()
     await pay.getByRole('button', { name: 'Cancel QR' }).click()
     await expect(pay.getByRole('button', { name: 'Show ABA QR · $11.55' })).toBeVisible()
     await expect(screen.getByRole('img', { name: 'Scan to pay' })).toHaveCount(0)
     await expect(screen.getByRole('complementary', { name: 'Total' })).toContainText('$11.55')

     // A new QR, then paid by card without Cancel QR (decided 2026-12-15): the POS cancels its own
     // waiting QR first — not refused with "The guest is paying online"
     await pay.getByRole('button', { name: 'Show ABA QR · $11.55' }).click()
     await expect(screen.getByRole('img', { name: 'Scan to pay' })).toBeVisible()

     // Paid by card (not ABA): "Thank you" too; Next sale: welcome
     await pay.getByRole('radio', { name: 'Card' }).click()
     await pay.getByRole('button', { name: 'Confirm card · $11.55' }).click()
     await expect(page.getByText(/^Paid · INV-E2EBST-\d{4}-\d{5}$/)).toBeVisible()
     await expect(screen.getByRole('heading', { name: 'Thank you!' })).toBeVisible()
     await expect(screen.getByText('Payment received · $11.55')).toBeVisible()
     await page.getByRole('button', { name: 'Next sale' }).click()
     await expect(screen.getByRole('heading', { name: 'Welcome' })).toBeVisible()
})

test('POS: "The guest is paying" while their ABA QR is open; gone once they paid', async ({
     page,
     browser,
}) => {
     const guest = await browser.newPage()
     await guestOrders(guest, tableUrl)
     await apiLogin(page, testOwner)
     await serve(page)

     // The guest opens their bill and pays with ABA KHQR: the QR waits on their phone
     await guest.getByRole('link', { name: 'View bill' }).click()
     await guest.reload()
     // Choose ABA KHQR (chosen first already), then "Pay $…"
     await guest.getByRole('radio', { name: /^ABA KHQR/ }).click()
     await guest.getByRole('button', { name: /^Pay \$/ }).click()
     await expect(guest.getByText('Waiting for payment…')).toBeVisible()

     // The POS: a warning on T01's ticket and in Take payment, so it isn't charged twice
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
     const warning =
          /^The guest is paying \$11\.55 with ABA on their phone \(until .+\)\. Wait for it before you charge, or the bill is paid twice\.$/
     await expect(page.getByText(warning)).toBeVisible()
     // Locked meanwhile: no Charge, no Cancel, no Void, no Discount (the server refuses them too)
     const ticket = page.getByRole('region', { name: 'Table T01', exact: true })
     await expect(page.getByRole('link', { name: /^Charge/ })).toHaveCount(0)
     await expect(ticket.getByRole('button', { name: 'Cancel' })).toHaveCount(0)
     await expect(ticket.getByRole('button', { name: /^Void/ })).toHaveCount(0)
     await expect(page.getByRole('button', { name: 'Discount', exact: true })).toHaveCount(0)
     // Take payment opened anyway (its address): the same warning
     await page.goto(`/pos?visit=${docs[0]!.id}&pay=1`)
     const pay = page.getByRole('dialog', { name: 'Take payment · Table T01' })
     await expect(pay.getByText(warning)).toBeVisible()
     await pay.getByRole('button', { name: 'Close' }).click()

     // The guest's bank approves: nothing left to charge, no warning
     await guest.getByRole('button', { name: 'Simulate payment' }).click()
     await expect(guest.getByRole('heading', { name: 'Payment successful' })).toBeVisible()
     await guest.close()
     await page.reload()
     await expect(page.getByText(warning)).toHaveCount(0)
     await expect(page.getByRole('link', { name: /^Charge/ })).toHaveCount(0)
     // Served and paid in full: the visit is over, the POS is back to a new sale
     await expect(page.getByRole('region', { name: 'Table T01', exact: true })).toHaveCount(0)
})

test('POS: the guest paid their order (still cooking), staff add more — the bill is only the new order', async ({
     page,
     browser,
}) => {
     // A pay-first branch (Settings → Kitchen & service): the guest pays with ABA, then it cooks
     const payload = await getPayload({ config })
     const outlets = await payload.find({
          collection: 'outlets',
          where: { 'tenant.slug': { equals: testRestaurant.slug } },
          depth: 0,
          overrideAccess: true,
     })
     const outletIds = outlets.docs.map((o) => o.id)
     const payFirst = (on: boolean) =>
          Promise.all(
               outletIds.map((id) =>
                    payload.update({
                         collection: 'outlets',
                         id,
                         data: { guestPayFirst: on },
                         overrideAccess: true,
                    }),
               ),
          )
     await payFirst(true)
     try {
          const guest = await browser.newPage()
          await guest.goto(tableUrl)
          await guest.getByRole('button', { name: 'Add Fish Amok' }).click()
          await guest.getByRole('button', { name: /View cart/ }).click()
          await guest.getByRole('button', { name: /^Checkout · / }).click()
          await guest.getByRole('radio', { name: /^ABA KHQR/ }).click()
          await guest.getByRole('button', { name: /^Pay \$/ }).click()
          await guest.getByRole('button', { name: 'Simulate payment' }).click()
          await expect(guest.getByRole('heading', { name: 'Payment successful' })).toBeVisible()
          await guest.close()
     } finally {
          await payFirst(false)
     }

     // Staff add a dish to T01 on the POS
     await apiLogin(page, testOwner)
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
     const ticket = page.getByRole('region', { name: 'Table T01', exact: true })
     await page.getByRole('button', { name: 'Add Fish Amok' }).click()
     await ticket.getByRole('button', { name: 'Send to kitchen' }).click()
     await expect(page.getByText(/^Order #\d{4} sent · Table T01$/)).toBeVisible()

     // The guest's order shows as paid (with its receipt), and Charge is only for the new one
     const paid = ticket.getByRole('list', { name: 'Already paid' })
     await expect(paid.getByText(/^Paid · INV-/)).toBeVisible()
     await expect(paid.getByRole('listitem')).toHaveCount(1)
     // The bill is only the new order ($11.55, not $23.10); it's charged once served, as at any table
     await expect(
          ticket.getByRole('list', { name: 'Orders on this bill' }).getByRole('listitem'),
     ).toHaveCount(1)
     await expect(ticket.getByRole('definition').last()).toContainText('$11.55')
     await expect(ticket.getByText('Serve or cancel the remaining orders first.')).toBeVisible()
})
