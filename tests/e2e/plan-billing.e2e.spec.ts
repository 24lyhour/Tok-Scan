/**
 * Plan & billing (Module 15, guide p.26): tok-scan staff set up tok-scan's own ABA account in the
 * console (Payment gateways); the owner chooses a plan and pays it with that ABA KHQR (the dev
 * server's fake bank, `ABA_FAKE=1`; without it, by transfer), renews by card with auto-renew on
 * (the card saved at ABA) and turns it off, then upgrades and pays by bank transfer, which tok-scan staff mark paid in the console. The
 * dashboard warns only in the trial's last week.
 */
import config from '@payload-config'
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

     // Link a card: ABA's card page (here the fake bank's), its 3-D Secure code, nothing charged
     await offer.getByRole('button', { name: 'Link a card' }).click()
     const linkCard = page.getByRole('dialog', { name: 'Link a card for auto-renew' })
     await expect(linkCard).toContainText('Nothing is charged now.')
     await linkCard.getByRole('button', { name: 'Continue to ABA’s card page' }).click()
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
     await linkAccount.getByRole('button', { name: 'Show ABA’s QR' }).click()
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
