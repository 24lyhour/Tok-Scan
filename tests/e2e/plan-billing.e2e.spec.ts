/**
 * Plan & billing (Module 15, guide p.26): tok-scan staff set up tok-scan's own ABA account in the
 * console (Payment gateways); the owner chooses a plan and pays it with that ABA KHQR (the dev
 * server's fake bank, `ABA_FAKE=1`; without it, by transfer), renews by card with auto-renew on
 * (the card saved at ABA) and turns it off, then upgrades and pays by bank transfer, which tok-scan staff mark paid in the console. The
 * dashboard warns only in the trial's last week.
 */
import { readFile } from 'node:fs/promises'

import config from '@payload-config'
import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import { type Browser, expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import type { TokscanBilling } from '@/payload-types'

import { apiLogin } from '../helpers/api-login'
import {
     createTestRestaurant,
     ensureTestSuperAdmin,
     resetTestOwner,
     testOwner,
     testSuperAdmin,
} from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

let organizationId = 0

/** tok-scan's own account is ONE shared record: kept here, put back after the tests */
let savedGateway: TokscanBilling | null = null
const BANK_DETAILS = 'ABA 000 111 222 · TOK SCAN E2E'

/** The dev server's fake bank: ABA_FAKE=1 in .env (read by the server and this test alike) */
const fakeAba = process.env.ABA_FAKE === '1'

/** tok-scan staff mark the restaurant's waiting invoice paid (org panel → Plan & billing) */
async function markPaidInConsole(
     browser: Browser,
     reference: string,
     before: string,
     after: string,
) {
     const staff = await browser.newPage()
     await apiLogin(staff, testSuperAdmin)
     await staff.goto(`/console/organizations?org=${organizationId}`)
     const block = staff.getByTestId('org-billing')
     await expect(block).toContainText('Waiting for payment')
     await expect(block).toContainText(before)
     await block.getByRole('button', { name: 'Mark paid…' }).click()
     const mark = staff.getByRole('alertdialog', { name: /Mark TS-\d{4}-\d{4} paid\?/ })
     await mark.getByLabel('Bank reference').fill(reference)
     await mark.getByRole('button', { name: 'Yes, mark paid' }).click()
     await expect(staff.getByText('Marked paid — the plan is updated.')).toBeVisible()
     await expect(block).toContainText('No invoice waiting for payment.')
     await expect(block).toContainText(after)
     await expect(block).toContainText(reference)
     await staff.close()
}

test.beforeAll(async () => {
     await ensureTestSuperAdmin()
     await resetTestOwner()
     organizationId = await createTestRestaurant()
     // Start with no tok-scan ABA account (the console test below sets it up)
     const payload = await getPayload({ config })
     savedGateway = await payload.findGlobal({ slug: 'tokscan-billing', overrideAccess: true })
     await payload.updateGlobal({
          slug: 'tokscan-billing',
          data: {
               abaMerchantId: null,
               abaApiKey: null,
               abaActive: false,
               checkedAt: null,
               checkOk: null,
               checkMessage: null,
               bankTransfer: null,
               offerKhqr: true,
               offerAbaPay: true,
               offerCards: true,
               offerAutoRenew: true,
          },
          overrideAccess: true,
     })
})

test.afterAll(async () => {
     if (!savedGateway) return
     const payload = await getPayload({ config })
     const g = savedGateway
     // The saved key is already encrypted: written back as it was
     await payload.updateGlobal({
          slug: 'tokscan-billing',
          data: {
               abaMerchantId: g.abaMerchantId ?? null,
               abaApiKey: g.abaApiKey ?? null,
               abaSandbox: g.abaSandbox ?? true,
               abaActive: g.abaActive ?? false,
               checkedAt: g.checkedAt ?? null,
               checkOk: g.checkOk ?? null,
               checkMessage: g.checkMessage ?? null,
               bankTransfer: g.bankTransfer ?? null,
               offerKhqr: g.offerKhqr ?? true,
               offerAbaPay: g.offerAbaPay ?? true,
               offerCards: g.offerCards ?? true,
               offerAutoRenew: g.offerAutoRenew ?? true,
          },
          overrideAccess: true,
     })
})

test('tok-scan staff set up tok-scan’s own ABA account in the console (Payment gateways)', async ({
     page,
}) => {
     await apiLogin(page, testSuperAdmin)
     await page.goto('/console')
     await page.getByRole('link', { name: 'Gateway partners' }).click()
     await expect(page).toHaveURL(/\/console\/gateways$/)
     await expect(page.getByText('tok-scan’s ABA PayWay account')).toBeVisible()

     // Online payment can't be switched on before a successful test
     const online = page.getByRole('switch', {
          name: 'Restaurants can pay their plan online',
     })
     await expect(online).toBeDisabled()

     await page.getByLabel(/^Merchant ID/).fill('tokscan-e2e')
     await page.getByLabel(/^API key/).fill('e2e-secret-key')
     await page.getByLabel(/^Bank transfer details/).fill(BANK_DETAILS)
     await page.getByRole('button', { name: 'Save and lock' }).click()
     await expect(page.getByText('Saved', { exact: true })).toBeVisible()
     // Saved keys are locked (read-only); the key is never shown again
     await expect(page.getByText('Saved · encrypted')).toBeVisible()
     await expect(page.getByRole('status').filter({ hasText: 'Locked' })).toBeVisible()

     if (!fakeAba) return // A real ABA would refuse made-up keys: owners pay by transfer below
     await page.getByRole('button', { name: 'Test connection' }).click()
     await expect(
          page.getByRole('status').filter({ hasText: 'ABA accepted the keys' }),
     ).toBeVisible()
     await online.click()
     await expect(page.getByText('Online payment is on.')).toBeVisible()
     await expect(online).toHaveAttribute('aria-checked', 'true')
})

test('the dashboard warns in the last week of the trial; the plan card and badge open Plan & billing', async ({
     page,
}) => {
     // Two days of trial left
     const payload = await getPayload({ config })
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: { trialEndsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString() },
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     const notice = page.getByTestId('plan-notice')
     await expect(notice).toContainText('Your free trial ends on')
     await expect(notice).toContainText('2 days left')
     await notice.getByRole('link', { name: 'Choose a plan' }).click()
     await expect(page).toHaveURL(/\/settings\/billing#plans$/)

     // Plan & billing is the first Settings tab; the sidebar card and the top bar badge open it
     await expect(
          page
               .getByRole('navigation', { name: /Settings/ })
               .getByRole('link')
               .first(),
     ).toHaveText(/Plan & billing/)
     await page.goto('/dashboard')
     await page.getByTestId('sidebar-plan').click()
     await expect(page).toHaveURL(/\/settings\/billing$/)
     await page.goto('/dashboard')
     await page.getByRole('link', { name: 'Free trial', exact: true }).click()
     await expect(page).toHaveURL(/\/settings\/billing$/)
})

test('the owner chooses Growth monthly and pays it (ABA KHQR, or by transfer)', async ({
     page,
     browser,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     await expect(page.getByRole('heading', { name: 'Plan & billing' }).first()).toBeVisible()
     await expect(page.getByTestId('plan-banner')).toContainText('free trial')
     await expect(page.getByTestId('current-plan')).toContainText('Free trial')

     await page.getByRole('radio', { name: /Monthly/ }).click()
     await page.getByRole('button', { name: 'Choose · Growth' }).click()
     const confirm = page.getByRole('dialog', { name: 'Growth · Monthly' })
     await expect(confirm.getByTestId('plan-total')).toHaveText('$49')
     // What Growth gives: its limits beside what is used now, and every feature (Starter's too)
     const included = confirm.getByTestId('plan-included')
     await expect(included).toContainText('What you get with Growth')
     await expect(included).toContainText('you use 1')
     await expect(included).toContainText('All menu designs')
     await expect(included).toContainText('QR menu & ordering')
     await expect(included).toContainText('Split & partial bills')
     await expect(included).not.toContainText('Everything in')
     await confirm.getByRole('button', { name: 'Continue to payment' }).click()

     const invoice = page.getByTestId('open-invoice')
     await expect(invoice).toContainText('Waiting for payment')
     await expect(invoice).toContainText('Growth · Monthly · New plan')
     // How to pay: ABA KHQR, card, or bank transfer — with the details tok-scan saved in the console
     await invoice.getByRole('button', { name: /^Bank transfer/ }).click()
     await expect(invoice.getByTestId('bank-transfer')).toContainText(BANK_DETAILS)
     if (fakeAba) {
          await invoice.getByRole('button', { name: /^ABA KHQR/ }).click()
          const pay = page.getByRole('dialog', { name: 'Pay with ABA KHQR' })
          await pay.getByRole('button', { name: 'Simulate payment (test)' }).click()
          await expect(page.getByText('Paid — thank you! Your plan is updated.')).toBeVisible()
     } else {
          // No tok-scan ABA keys (and no fake bank): only the bank transfer is offered
          await expect(invoice).toContainText('Paying online isn’t available yet')
          await expect(invoice.getByRole('button', { name: /^ABA KHQR/ })).toBeDisabled()
          await markPaidInConsole(
               browser,
               'ABA-TRF-E2E-000',
               'Free trial',
               'Growth · Monthly · paid until',
          )
          await page.reload()
     }

     await expect(page.getByTestId('open-invoice')).toHaveCount(0)
     await expect(page.getByTestId('current-plan')).toContainText('Growth')
     await expect(page.getByTestId('plan-banner')).toContainText('You’re on Growth')
     await expect(page.getByRole('cell', { name: 'Paid' }).first()).toBeVisible()

     // Paid → the restaurant is active by itself: no approval by tok-scan
     const payload = await getPayload({ config })
     const org = await payload.findByID({
          collection: 'organizations',
          id: organizationId,
          depth: 0,
          overrideAccess: true,
     })
     expect(org.status).toBe('active')

     // Paid for a month: nothing on the dashboard
     await page.goto('/dashboard')
     await expect(page.getByText('Best sellers').first()).toBeVisible()
     await expect(page.getByTestId('plan-notice')).toHaveCount(0)
})

test('a paid invoice has its receipt: A4, to download as PDF, print or share', async ({
     page,
     browser,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     // Paid in the test before: Billing history links its receipt
     const link = page.getByRole('link', { name: /^Receipt for TS-/ }).first()
     const number = (await link.getAttribute('aria-label'))!.replace('Receipt for ', '')
     await link.click()
     await expect(page).toHaveURL(new RegExp(`/plan-receipt/${number}$`))
     const receipt = page.getByTestId('plan-receipt')
     await expect(receipt).toContainText(number)
     // The subscription bought: plan, billing, the dates it covers, what it includes
     await expect(receipt).toContainText('Growth plan')
     await expect(receipt).toContainText('Monthly · $49.00 a month')
     await expect(receipt).toContainText('Staff seats 25')
     await expect(receipt).toContainText('Growth plan — monthly subscription')
     await expect(receipt).toContainText('Billed to')
     await expect(page.getByTestId('plan-receipt-total')).toHaveText('$49.00')
     await expect(receipt).toContainText(fakeAba ? 'Paid · ABA PayWay' : 'Paid · Bank transfer')
     await expect(receipt.getByRole('img', { name: 'Scan to verify this receipt' })).toBeVisible()
     await expect(page.getByRole('button', { name: 'Print' })).toBeVisible()
     // Download PDF: an A4 PDF file named after the invoice
     const [pdf] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('button', { name: 'Download PDF' }).click(),
     ])
     expect(pdf.suggestedFilename()).toBe(`${number}.pdf`)
     const head = await readFile((await pdf.path())!, { encoding: 'latin1' })
     expect(head.startsWith('%PDF-')).toBe(true)

     // Share: a private link that opens this receipt for anyone, without logging in
     const share = page.getByRole('button', { name: 'Share' })
     const shared = (await share.getAttribute('data-share-url'))!
     expect(shared).toMatch(new RegExp(`/plan-receipt/${number}\\?k=[A-Za-z0-9_-]{32}$`))
     const guest = await browser.newContext()
     try {
          const view = await guest.newPage()
          await view.goto(shared)
          await expect(view.getByTestId('plan-receipt')).toContainText(number)
          await expect(view.getByText('Shared receipt')).toBeVisible()
          await expect(view.getByRole('button', { name: 'Share' })).toHaveCount(0)
          // A changed key, or the key on another number: nothing
          await view.goto(`${shared.slice(0, -1)}${shared.endsWith('A') ? 'B' : 'A'}`)
          await expect(view.getByTestId('plan-receipt')).toHaveCount(0)
          await view.goto(shared.replace(number, 'TS-0000-0000'))
          await expect(view.getByTestId('plan-receipt')).toHaveCount(0)
     } finally {
          await guest.close()
     }

     // Another restaurant's (or an unknown) number: no receipt
     await page.goto('/plan-receipt/TS-0000-0000')
     await expect(page.getByText('This receipt doesn’t exist')).toBeVisible()
     await expect(page.getByTestId('plan-receipt')).toHaveCount(0)
})

test('the owner renews Growth by card with auto-renew on, then turns it off', async ({ page }) => {
     test.skip(!fakeAba, 'needs the dev server’s fake bank (ABA_FAKE=1)')
     // Renew shows in the paid month's last two weeks: the month now ends in 10 days
     const payload = await getPayload({ config })
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: { paidUntil: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString() },
          depth: 0,
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     await page.getByRole('radio', { name: /Monthly/ }).click()
     await page.getByRole('button', { name: 'Renew · Growth' }).click()
     await page
          .getByRole('dialog', { name: 'Growth · Monthly' })
          .getByRole('button', { name: 'Continue to payment' })
          .click()

     const invoice = page.getByTestId('open-invoice')
     await expect(invoice).toContainText('Renewal')
     // A monthly plan at its full price: chosen before ABA's window, the card is saved for auto-renew
     await invoice.getByRole('switch', { name: 'Renew automatically each month' }).click()
     await expect(invoice).toContainText('Saved for auto-renew')
     // ABA's order: Credit/Debit Card → ABA's card window at once (nothing asked before it)
     await invoice.getByRole('button', { name: /^Credit \/ debit card/ }).click()
     const pay = page.getByRole('dialog', { name: 'Pay by card' })

     // The fake bank's pretend ABA card window (as ABA's guide), then the 3-D Secure code
     const card = pay.getByTestId('test-card-page')
     await expect(card).toContainText('Credit/Debit Card')
     await expect(card).toContainText('49.00 USD')
     await expect(
          card.getByRole('checkbox', { name: 'Save card for future payments' }),
     ).toBeChecked()
     await card.getByLabel('Card number').fill('4242424242424242')
     await expect(card.getByLabel('Card number')).toHaveValue('4242 4242 4242 4242')
     await card.getByLabel('Expiry date').fill('1230')
     await card.getByLabel('CVV').fill('123')
     await card.getByRole('button', { name: 'Pay $49.00' }).click()
     await card.getByLabel('Verification code').fill('000000')
     await card.getByRole('button', { name: 'Verify', exact: true }).click()
     await expect(card).toContainText('That code is wrong.')
     await card.getByLabel('Verification code').fill('123456')
     await card.getByRole('button', { name: 'Verify', exact: true }).click()

     // 3 Success, then the page shows the plan renewing by itself
     const paid = page.getByRole('dialog', { name: 'Payment successful' })
     await expect(paid).toContainText('$49.00')
     await expect(paid).toContainText('your card is saved to renew it each month')
     await paid.getByRole('button', { name: 'Continue' }).click()
     await expect(paid).toHaveCount(0)

     const auto = page.getByTestId('auto-renew')
     await expect(auto).toContainText('Auto-renew · on')
     await expect(auto).toContainText('Visa •••• 4242')
     // Renews by itself: no "Renew" nudge
     await expect(page.getByTestId('plan-banner')).not.toContainText('Renew Growth')

     await auto.getByRole('button', { name: 'Turn off' }).click()
     const off = page.getByRole('alertdialog', { name: 'Turn off auto-renew?' })
     await off.getByRole('button', { name: 'Turn off' }).click()
     await expect(page.getByText('Auto-renew is off.')).toBeVisible()
     await expect(page.getByTestId('auto-renew')).toHaveCount(0)
})

test('the owner sets up auto-renew without paying: links a card, then an ABA account', async ({
     page,
}) => {
     test.skip(!fakeAba, 'needs the dev server’s fake bank (ABA_FAKE=1)')
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     // Growth monthly is paid and auto-renew is off: offered without paying
     const offer = page.getByTestId('set-up-auto-renew')
     await expect(offer).toContainText('$49.00')

     // Link a card: straight to ABA's card page (here the fake bank's), its 3-D Secure code, nothing charged
     await offer.getByRole('button', { name: 'Link a card' }).click()
     const linkCard = page.getByRole('dialog', { name: 'Link a card for auto-renew' })
     const card = linkCard.getByTestId('test-card-page')
     await card.getByLabel('Card number').fill('4242424242424242')
     await card.getByLabel('Expiry date').fill('1230')
     await card.getByLabel('CVV').fill('123')
     await card.getByRole('button', { name: 'Save card', exact: true }).click()
     await card.getByLabel('Verification code').fill('123456')
     await card.getByRole('button', { name: 'Verify', exact: true }).click()
     const on = page.getByRole('dialog', { name: 'Auto-renew is on' })
     await expect(on).toContainText('Growth now renews by itself')
     await on.getByRole('button', { name: 'Continue' }).click()
     const auto = page.getByTestId('auto-renew')
     await expect(auto).toContainText('Auto-renew · on')
     await expect(auto).toContainText('Visa •••• 4242')
     await expect(page.getByTestId('set-up-auto-renew')).toHaveCount(0)

     await auto.getByRole('button', { name: 'Turn off' }).click()
     await page
          .getByRole('alertdialog', { name: 'Turn off auto-renew?' })
          .getByRole('button', { name: 'Turn off' })
          .click()
     await expect(page.getByTestId('auto-renew')).toHaveCount(0)

     // Link an ABA account: ABA's QR (approved in ABA Mobile — here simulated)
     await page
          .getByTestId('set-up-auto-renew')
          .getByRole('button', { name: 'Link ABA account' })
          .click()
     const linkAccount = page.getByRole('dialog', { name: 'Link your ABA account for auto-renew' })
     await expect(
          linkAccount.getByRole('img', { name: 'ABA’s QR to link your ABA account' }),
     ).toBeVisible()
     await linkAccount.getByRole('button', { name: 'Simulate approve (test)' }).click()
     await page
          .getByRole('dialog', { name: 'Auto-renew is on' })
          .getByRole('button', { name: 'Continue' })
          .click()
     await expect(page.getByTestId('auto-renew')).toContainText('ABA ACCOUNT •••• 2222')

     await page.getByTestId('auto-renew').getByRole('button', { name: 'Turn off' }).click()
     await page
          .getByRole('alertdialog', { name: 'Turn off auto-renew?' })
          .getByRole('button', { name: 'Turn off' })
          .click()
     await expect(page.getByTestId('auto-renew')).toHaveCount(0)
})

test('a link closed before any card is entered is dropped: auto-renew never shows as on', async ({
     page,
}) => {
     test.skip(!fakeAba, 'needs the dev server’s fake bank (ABA_FAKE=1)')
     const payload = await getPayload({ config })
     await payload.delete({
          collection: 'plan-autopay',
          where: { tenant: { equals: organizationId } },
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')

     // Link a card, then close ABA's card page without typing anything
     await page
          .getByTestId('set-up-auto-renew')
          .getByRole('button', { name: 'Link a card' })
          .click()
     const linkCard = page.getByRole('dialog', { name: 'Link a card for auto-renew' })
     await expect(linkCard.getByTestId('test-card-page')).toBeVisible()
     await linkCard.getByRole('button', { name: 'Close' }).click()
     await expect(linkCard).toHaveCount(0)
     await expect(page.getByTestId('auto-renew')).toHaveCount(0)
     await expect(page.getByTestId('set-up-auto-renew')).toBeVisible()
     const rows = await payload.find({
          collection: 'plan-autopay',
          where: { tenant: { equals: organizationId }, status: { equals: 'pending' } },
          overrideAccess: true,
     })
     expect(rows.totalDocs).toBe(0)

     // ABA's own window closed instead (the page shows "saving your card"): Stop linking
     await page
          .getByTestId('set-up-auto-renew')
          .getByRole('button', { name: 'Link ABA account' })
          .click()
     await expect(
          page.getByRole('dialog', { name: 'Link your ABA account for auto-renew' }),
     ).toBeVisible()
     await page.reload()
     const auto = page.getByTestId('auto-renew')
     await expect(auto).toContainText('Auto-renew · saving your card')
     await auto.getByRole('button', { name: 'Stop linking' }).click()
     await page
          .getByRole('alertdialog', { name: 'Stop linking?' })
          .getByRole('button', { name: 'Stop linking' })
          .click()
     await expect(page.getByTestId('auto-renew')).toHaveCount(0)
     await expect(page.getByTestId('set-up-auto-renew')).toBeVisible()
})

test('tok-scan staff switch ways to pay off (Payment methods): owners no longer see them', async ({
     page,
     browser,
}) => {
     test.skip(!fakeAba, 'needs the dev server’s fake bank (ABA_FAKE=1)')
     // Console: ABA KHQR and cards off (e.g. ABA hasn't enabled them yet)
     const staff = await browser.newPage()
     await apiLogin(staff, testSuperAdmin)
     await staff.goto('/console/gateways')
     const methods = staff.getByTestId('gateway-methods')
     await expect(methods).toContainText('Bank transfer')
     await expect(methods).toContainText('Always on')
     const flip = async (name: string, on: boolean) => {
          const toggle = methods.getByRole('switch', { name })
          await toggle.click()
          await expect(
               staff.getByText(`${name}: ${on ? 'on' : 'off'} for restaurants.`),
          ).toBeVisible()
          await expect(toggle).toHaveAttribute('aria-checked', String(on))
     }
     await flip('ABA KHQR', false)
     await flip('Credit / debit card', false)

     try {
          // Owner: Set up auto-renew offers the ABA account only
          await apiLogin(page, testOwner)
          await page.goto('/settings/billing')
          const offer = page.getByTestId('set-up-auto-renew')
          await expect(offer.getByRole('button', { name: 'Link ABA account' })).toBeVisible()
          await expect(offer.getByRole('button', { name: 'Link a card' })).toHaveCount(0)

          // An invoice to pay (an upgrade): ABA PAY and bank transfer only
          await page.getByRole('radio', { name: /Monthly/ }).click()
          await page.getByRole('button', { name: 'Upgrade · Premium' }).click()
          await page
               .getByRole('dialog', { name: 'Premium · Monthly' })
               .getByRole('button', { name: 'Continue to payment' })
               .click()
          const invoice = page.getByTestId('open-invoice')
          await expect(invoice.getByRole('button', { name: /^ABA PAY/ })).toBeEnabled()
          await expect(invoice.getByRole('button', { name: /^Bank transfer/ })).toBeVisible()
          await expect(invoice.getByRole('button', { name: /^ABA KHQR/ })).toHaveCount(0)
          await expect(invoice.getByRole('button', { name: /^Credit \/ debit card/ })).toHaveCount(
               0,
          )

          // Put the invoice away (the next tests start without one)
          await invoice.getByRole('button', { name: 'Cancel this invoice' }).click()
          await page
               .getByRole('alertdialog', { name: /^Cancel invoice/ })
               .getByRole('button', { name: 'Cancel this invoice' })
               .click()
          await expect(page.getByTestId('open-invoice')).toHaveCount(0)
     } finally {
          await flip('ABA KHQR', true)
          await flip('Credit / debit card', true)
          await staff.close()
     }
})

test('a declined auto-renew charge: when it is tried again, on Plan & billing and the dashboard', async ({
     page,
}) => {
     // Auto-renew on, its first charge declined an hour ago (tried again tomorrow)
     const payload = await getPayload({ config })
     const mine = { tenant: { equals: organizationId } }
     await payload.delete({ collection: 'plan-autopay', where: mine, overrideAccess: true })
     const row = await payload.create({
          collection: 'plan-autopay',
          data: {
               tenant: organizationId,
               customerId: `tsorg${String(organizationId).padStart(4, '0')}`,
               status: 'active',
               method: 'linkCard',
               plan: 'growth',
               amount: 49,
               cardType: 'Visa',
               last4: '4242',
               failures: 1,
               lastTriedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
               lastError: 'Insufficient funds',
          },
          overrideAccess: true,
     })
     try {
          await apiLogin(page, testOwner)
          await page.goto('/settings/billing')
          const retry = page.getByTestId('auto-renew-retry')
          await expect(retry).toContainText('(Insufficient funds)')
          await expect(retry).toContainText('We’ll try Visa •••• 4242 again on')
          await expect(page.getByTestId('auto-renew')).toContainText('Auto-renew · on')

          // An invoice waiting (here an upgrade): the dashboard says the card was declined
          await page.getByRole('radio', { name: /Monthly/ }).click()
          await page.getByRole('button', { name: 'Upgrade · Premium' }).click()
          await page
               .getByRole('dialog', { name: 'Premium · Monthly' })
               .getByRole('button', { name: 'Continue to payment' })
               .click()
          await expect(page.getByTestId('open-invoice')).toBeVisible()
          await page.goto('/dashboard')
          const notice = page.getByTestId('plan-notice')
          await expect(notice).toContainText('Auto-renew couldn’t charge Visa •••• 4242')
          await expect(notice).toContainText('We’ll try again on')
          await notice.getByRole('link', { name: /^Pay / }).click()
          await expect(page).toHaveURL(/\/settings\/billing$/)

          // Put the invoice away (the next tests start without one)
          const invoice = page.getByTestId('open-invoice')
          await invoice.getByRole('button', { name: 'Cancel this invoice' }).click()
          await page
               .getByRole('alertdialog', { name: /^Cancel invoice/ })
               .getByRole('button', { name: 'Cancel this invoice' })
               .click()
          await expect(page.getByTestId('open-invoice')).toHaveCount(0)
     } finally {
          await payload.delete({
               collection: 'plan-autopay',
               id: row.id,
               overrideAccess: true,
          })
     }
})

test('a saved card that expires: "expires on" before, "expired on" after — on Plan & billing', async ({
     page,
}) => {
     const payload = await getPayload({ config })
     const DAY = 24 * 60 * 60 * 1000
     const mine = { tenant: { equals: organizationId } }
     await payload.delete({ collection: 'plan-autopay', where: mine, overrideAccess: true })
     const row = await payload.create({
          collection: 'plan-autopay',
          data: {
               tenant: organizationId,
               customerId: `tsorg${String(organizationId).padStart(4, '0')}`,
               status: 'active',
               method: 'linkCard',
               plan: 'growth',
               amount: 49,
               cardType: 'Visa',
               last4: '4242',
               expiresAt: new Date(Date.now() + 10 * DAY).toISOString(),
          },
          overrideAccess: true,
     })
     try {
          await apiLogin(page, testOwner)
          await page.goto('/settings/billing')
          await expect(page.getByTestId('auto-renew-expiring')).toContainText(
               'Visa •••• 4242 expires on',
          )
          await expect(page.getByTestId('auto-renew-expired')).toHaveCount(0)

          // Its date passed: auto-renew can't charge it
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: { expiresAt: new Date(Date.now() - DAY).toISOString() },
               overrideAccess: true,
          })
          await page.reload()
          const expired = page.getByTestId('auto-renew-expired')
          await expect(expired).toContainText('Visa •••• 4242 expired on')
          await expect(expired).toContainText('auto-renew can’t charge it')
          await expect(page.getByTestId('auto-renew-expiring')).toHaveCount(0)

          // The renewal came due: not charged, auto-renew stopped — said so, not "declined"
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: { status: 'failed', stopped: 'expired' },
               overrideAccess: true,
          })
          await page.reload()
          await expect(page.getByTestId('auto-renew')).toContainText(
               'Stopped: Visa •••• 4242 had expired, so it wasn’t charged.',
          )
     } finally {
          await payload.delete({ collection: 'plan-autopay', id: row.id, overrideAccess: true })
     }
})

test('a link ABA never answers stops waiting: "not saved", and it is offered again', async ({
     page,
}) => {
     // A card link started 6 minutes ago that ABA never answered (e.g. refused on its own page:
     // "Service is not enable", code 32): no token will come
     const payload = await getPayload({ config })
     await payload.delete({
          collection: 'plan-autopay',
          where: { tenant: { equals: organizationId } },
          overrideAccess: true,
     })
     const link = await payload.create({
          collection: 'plan-autopay',
          data: {
               tenant: organizationId,
               customerId: `tsorg${String(organizationId).padStart(4, '0')}`,
               status: 'pending',
               method: 'linkCard',
               requestId: `tsl${organizationId}xe2e`,
               plan: 'growth',
               amount: 49,
          },
          overrideAccess: true,
     })
     const db = (payload.db as unknown as PostgresAdapter).drizzle
     await db.execute(
          sql`UPDATE "plan_autopay" SET "updated_at" = now() - interval '6 minutes' WHERE "id" = ${link.id}`,
     )

     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     const auto = page.getByTestId('auto-renew')
     await expect(auto).toContainText('Auto-renew · not saved')
     await expect(auto).toContainText('ABA didn’t save your card or ABA account')
     // Try again: Set up auto-renew is offered below
     await expect(page.getByTestId('set-up-auto-renew')).toBeVisible()

     await auto.getByRole('button', { name: 'OK, put away' }).click()
     await page
          .getByRole('alertdialog', { name: 'Put this notice away?' })
          .getByRole('button', { name: 'OK, put away' })
          .click()
     await expect(page.getByTestId('auto-renew')).toHaveCount(0)
     await expect(page.getByTestId('set-up-auto-renew')).toBeVisible()
})

test('an upgrade paid by transfer: tok-scan marks it paid in the console', async ({
     page,
     browser,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     await page.getByRole('radio', { name: /Monthly/ }).click()
     await page.getByRole('button', { name: 'Upgrade · Premium' }).click()
     const confirm = page.getByRole('dialog', { name: 'Premium · Monthly' })
     await expect(confirm).toContainText('Unused days of your current plan')
     await confirm.getByRole('button', { name: 'Continue to payment' }).click()
     await expect(page.getByTestId('open-invoice')).toContainText('Upgrade')

     // tok-scan staff: the organization's panel → Plan & billing → Mark paid
     await markPaidInConsole(
          browser,
          'ABA-TRF-E2E-001',
          'Growth · Monthly · paid until',
          'Premium · Monthly · paid until',
     )

     // The owner sees Premium, the renewal day unchanged
     await page.reload()
     await expect(page.getByTestId('open-invoice')).toHaveCount(0)
     await expect(page.getByTestId('current-plan')).toContainText('Premium')
})

test('a smaller plan is booked, not charged: nothing locks, and it can be cancelled (Keep Premium)', async ({
     page,
}) => {
     // On Premium monthly with 20 days left, nothing waiting
     const payload = await getPayload({ config })
     await payload.update({
          collection: 'plan-invoices',
          where: { tenant: { equals: organizationId }, status: { equals: 'unpaid' } },
          data: { status: 'void' },
          overrideAccess: true,
     })
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: {
               plan: 'premium',
               planPeriod: 'month',
               paidUntil: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     await page.getByRole('radio', { name: /Monthly/ }).click()

     // Switch to Growth: booked from the end of this month — nothing to pay today
     await page.getByRole('button', { name: 'Switch · Growth' }).click()
     const confirm = page.getByRole('dialog', { name: 'Growth · Monthly' })
     await expect(confirm).toContainText('Nothing to pay today')
     await expect(confirm).toContainText(/To pay on /)
     await confirm.getByRole('button', { name: 'Book this plan' }).click()
     await expect(
          page.getByText(/Booked: Growth starts on .+\. Nothing to pay today\./),
     ).toBeVisible()

     // Shown as the next plan, no invoice to pay, and nothing locked
     const booked = page.getByTestId('booked-change')
     await expect(booked).toContainText('Next plan: Growth')
     await expect(booked).toContainText('paid when it starts')
     await expect(page.getByTestId('open-invoice')).toHaveCount(0)
     await expect(page.getByTestId('plan-banner')).toContainText('Then Growth (Monthly) starts.')
     await expect(page.getByRole('button', { name: 'Booked · Growth' })).toBeDisabled()
     await expect(page.getByRole('button', { name: 'Switch · Starter' })).toBeEnabled()

     // "Keep Premium" cancels it: Premium simply continues
     await page.getByRole('button', { name: 'Keep Premium · Premium' }).click()
     await expect(page.getByText('Change cancelled. You stay on Premium.')).toBeVisible()
     await expect(page.getByTestId('booked-change')).toHaveCount(0)
     await expect(page.getByRole('button', { name: 'Switch · Growth' })).toBeEnabled()

     // Booked again, then "Cancel change" on the Current plan card does the same
     await page.getByRole('button', { name: 'Switch · Growth' }).click()
     await page
          .getByRole('dialog', { name: 'Growth · Monthly' })
          .getByRole('button', { name: 'Book this plan' })
          .click()
     await page.getByTestId('cancel-change').click()
     await expect(page.getByText('Change cancelled. You stay on Premium.')).toBeVisible()
     await expect(page.getByTestId('booked-change')).toHaveCount(0)
})

test('a smaller plan booked: its limits apply already — told on Plan & billing, the switcher and Staff', async ({
     page,
}) => {
     // Premium, 20 days left; the restaurant has 1 outlet (Starter's limit)
     const payload = await getPayload({ config })
     await payload.update({
          collection: 'plan-invoices',
          where: { tenant: { equals: organizationId }, status: { equals: 'unpaid' } },
          data: { status: 'void' },
          overrideAccess: true,
     })
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: {
               plan: 'premium',
               planPeriod: 'month',
               paidUntil: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/settings/billing')
     await page.getByRole('radio', { name: /Monthly/ }).click()
     await page.getByRole('button', { name: 'Switch · Starter' }).click()
     await page
          .getByRole('dialog', { name: 'Starter · Monthly' })
          .getByRole('button', { name: 'Book this plan' })
          .click()

     // Plan & billing: Starter's limits from now, and how to lift them
     await expect(page.getByTestId('booked-limits')).toHaveText(
          'Until then, you can’t go over Starter’s limits: Outlets 1 · Tables 15 · Staff seats 5. Cancel the change to add more.',
     )
     await expect(page.getByTestId('booked-over')).toHaveCount(0)

     // The switcher: no "Create outlet" — cancel the change for more
     await page.goto('/dashboard')
     await page.getByRole('button', { name: 'Switch organization or outlet' }).click()
     await expect(page.getByRole('link', { name: /Starter is booked next/ })).toBeVisible()
     await expect(page.getByRole('button', { name: /Create outlet/ })).toHaveCount(0)

     // Staff: Starter's 5 seats count already
     await page.goto('/staff')
     await expect(page.getByTestId('staff-seats-booked')).toContainText(
          /Starter starts on .+ with 5 staff seats/,
     )
     await expect(page.getByText(/^[0-9]+ of 5 staff seats$/)).toBeVisible()

     // The server refuses a second outlet too (not just the switcher)
     await expect(
          payload.create({
               collection: 'outlets',
               data: { name: 'Second', tenant: organizationId },
               overrideAccess: true,
          }),
     ).rejects.toThrow(/plan booked from/)

     // Cancelled: Premium's limits again
     await page.goto('/settings/billing')
     await page.getByTestId('cancel-change').click()
     await expect(page.getByText('Change cancelled. You stay on Premium.')).toBeVisible()
     await page.goto('/staff')
     await expect(page.getByTestId('staff-seats-booked')).toHaveCount(0)
     await expect(page.getByText(/^[0-9]+ of 50 staff seats$/)).toBeVisible()
})

test('more used than the plan allows: a warning on the dashboard and Plan & billing', async ({
     page,
}) => {
     // A second outlet while on Premium, then the plan becomes Starter (as tok-scan could set it)
     const payload = await getPayload({ config })
     const second = await payload.create({
          collection: 'outlets',
          data: { name: 'Second', tenant: organizationId },
          depth: 0,
          overrideAccess: true,
     })
     const setPlan = (plan: 'starter' | 'premium') =>
          payload.update({
               collection: 'organizations',
               id: organizationId,
               data: {
                    plan,
                    planPeriod: 'month',
                    paidUntil: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(),
               },
               depth: 0,
               overrideAccess: true,
          })
     try {
          await setPlan('starter')
          await apiLogin(page, testOwner)
          await page.goto('/dashboard')
          const notice = page.getByTestId('plan-notice-over')
          await expect(notice).toContainText('You use more than your Starter plan allows.')
          await expect(notice).toContainText('You have 2 outlets; this plan allows 1.')
          await notice.getByRole('link', { name: 'See plans' }).click()
          await expect(page).toHaveURL(/\/settings\/billing/)
          await expect(page.getByTestId('plan-usage-over')).toContainText(
               'You use more than your plan allows',
          )
     } finally {
          await payload.delete({ collection: 'outlets', id: second.id, overrideAccess: true })
          await setPlan('premium')
     }
     await page.goto('/dashboard')
     await expect(page.getByTestId('plan-notice-over')).toHaveCount(0)
})

test('the plan ran out: 2 days of grace on every page, then locked — all but Plan & billing, and guests', async ({
     page,
     browser,
}) => {
     const payload = await getPayload({ config })
     const DAY = 24 * 60 * 60 * 1000
     const endedAgo = (days: number) =>
          payload.update({
               collection: 'organizations',
               id: organizationId,
               data: {
                    plan: 'growth',
                    planPeriod: 'month',
                    paidUntil: new Date(Date.now() - days * DAY).toISOString(),
               },
               depth: 0,
               overrideAccess: true,
          })
     const guestTable = `/r/e2e-bistro/t/T01?k=e2ekey01`
     await apiLogin(page, testOwner)

     // Ended yesterday: still working, a red bar on every page with "Pay now"
     await endedAgo(1)
     await page.goto('/dashboard')
     const grace = page.getByTestId('plan-grace')
     await expect(grace).toContainText('Your Growth plan ended on')
     await expect(grace).toContainText('or tok-scan locks your restaurant')
     await expect(page.getByTestId('plan-locked')).toHaveCount(0)
     await page.goto('/tables')
     await expect(page.getByTestId('plan-grace')).toBeVisible()
     const guest = await browser.newPage()
     await guest.goto(guestTable)
     await expect(guest.getByText('isn’t open here right now')).toHaveCount(0)
     // A tab opened before the lock, with a rate typed (saved after the lock below)
     const stale = await page.context().newPage()
     await stale.goto('/settings/rates')
     await stale.getByRole('button', { name: 'Add rate' }).click()
     const addRate = stale.getByRole('dialog', { name: 'Add an exchange rate' })
     await addRate.getByLabel('1 USD =').fill('4,321')
     const rates = () =>
          payload.count({
               collection: 'exchange-rates',
               where: { tenant: { equals: organizationId } },
               overrideAccess: true,
          })
     const ratesBefore = (await rates()).totalDocs

     // Ended 3 days ago: locked — every page shows the lock screen, guests can't order
     await endedAgo(3)
     await page.goto('/dashboard')
     const locked = page.getByTestId('plan-locked')
     await expect(locked).toContainText('Your restaurant is locked')
     await expect(locked).toContainText('2-day grace period is over')
     await page.goto('/tables')
     await expect(page.getByTestId('plan-locked')).toBeVisible()
     await guest.goto(guestTable)
     await expect(guest.getByText('isn’t open here right now')).toBeVisible()

     // The server refuses too: the old tab's Save sends the owner to Plan & billing, nothing saved
     await addRate.getByRole('button', { name: 'Save' }).click()
     await expect(stale).toHaveURL(/\/settings\/billing$/)
     expect((await rates()).totalDocs).toBe(ratesBefore)
     await stale.close()
     // …and Payload's API: no writes for a locked restaurant
     // (a table in this restaurant: refused before its fields are even checked)
     const apiWrite = () => page.request.post('/api/tables', { data: { tenant: organizationId } })
     expect((await apiWrite()).status()).toBe(403)

     // Plan & billing stays open: "Pay now" leads there, to pay and unlock
     await page.goto('/dashboard')
     await page.getByTestId('plan-locked').getByRole('link', { name: 'Pay now' }).click()
     await expect(page).toHaveURL(/\/settings\/billing/)
     await expect(page.getByTestId('plan-locked')).toHaveCount(0)
     await expect(page.getByRole('button', { name: 'Choose · Growth' })).toBeEnabled()

     // Paid (a new period): unlocked at once, for the owner and for guests
     await endedAgo(-20)
     await page.goto('/dashboard')
     await expect(page.getByTestId('plan-locked')).toHaveCount(0)
     // The API answers again (here: the incomplete table is refused as invalid, not forbidden)
     expect((await apiWrite()).status()).toBe(400)
     await expect(page.getByTestId('plan-grace')).toHaveCount(0)
     await guest.goto(guestTable)
     await expect(guest.getByText('isn’t open here right now')).toHaveCount(0)
     await guest.close()
})

test('a free trial locks the moment it ends; a next period already paid is never shown as ended', async ({
     page,
}) => {
     const payload = await getPayload({ config })
     const DAY = 24 * 60 * 60 * 1000
     const org = (data: Record<string, unknown>) =>
          payload.update({
               collection: 'organizations',
               id: organizationId,
               data,
               depth: 0,
               overrideAccess: true,
          })
     await apiLogin(page, testOwner)

     // Trial ended an hour ago: no grace days — locked, "Choose a plan"
     await org({
          plan: 'trial',
          planPeriod: null,
          paidUntil: null,
          trialEndsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
     })
     await page.goto('/dashboard')
     const locked = page.getByTestId('plan-locked')
     await expect(locked).toContainText('Your free trial ended on')
     await expect(locked.getByRole('link', { name: 'Choose a plan' })).toBeVisible()
     await expect(page.getByTestId('plan-grace')).toHaveCount(0)

     // Premium ended yesterday, but Growth for the next period is already paid (switched by the
     // daily job later): never "ended", never locked
     const paidUntil = new Date(Date.now() - DAY)
     await org({ plan: 'premium', planPeriod: 'month', paidUntil: paidUntil.toISOString() })
     const next = await payload.create({
          collection: 'plan-invoices',
          data: {
               tenant: organizationId,
               number: `TS-9912-${String(Date.now()).slice(-4)}`,
               plan: 'growth',
               period: 'month',
               kind: 'scheduled',
               amount: 49,
               listPrice: 49,
               credit: 0,
               periodStart: paidUntil.toISOString(),
               periodEnd: new Date(paidUntil.getTime() + 30 * DAY).toISOString(),
               status: 'paid',
               paidAt: new Date().toISOString(),
               applied: false,
          },
          depth: 0,
          overrideAccess: true,
     })
     try {
          await page.goto('/dashboard')
          await expect(page.getByTestId('plan-grace')).toHaveCount(0)
          await expect(page.getByTestId('plan-locked')).toHaveCount(0)
     } finally {
          await payload.delete({ collection: 'plan-invoices', id: next.id, overrideAccess: true })
          await org({ paidUntil: new Date(Date.now() + 20 * DAY).toISOString() })
     }
})
