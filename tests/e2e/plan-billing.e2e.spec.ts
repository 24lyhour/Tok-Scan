/**
 * Plan & billing (Module 15, guide p.26): the owner chooses a plan and pays tok-scan with
 * tok-scan's own ABA KHQR (the dev server's fake bank, `ABA_FAKE=1`; without it, by transfer),
 * then upgrades and pays by bank transfer, which tok-scan staff mark paid in the console. The
 * dashboard warns only in the trial's last week.
 */
import config from '@payload-config'
import { type Browser, expect, test } from '@playwright/test'
import { getPayload } from 'payload'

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
     await confirm.getByRole('button', { name: 'Continue to payment' }).click()

     const invoice = page.getByTestId('open-invoice')
     await expect(invoice).toContainText('Waiting for payment')
     await expect(invoice).toContainText('Growth · Monthly · New plan')
     if (fakeAba) {
          await invoice.getByRole('button', { name: 'Pay $49.00 with ABA KHQR' }).click()
          const pay = page.getByRole('dialog', { name: 'Pay with ABA KHQR' })
          await pay.getByRole('button', { name: 'Simulate payment (test)' }).click()
          await expect(page.getByText('Paid — thank you! Your plan is updated.')).toBeVisible()
     } else {
          // No tok-scan ABA keys (and no fake bank): only the bank transfer is offered
          await expect(invoice).toContainText('Paying online isn’t available yet')
          await expect(invoice.getByRole('button', { name: /with ABA KHQR/ })).toHaveCount(0)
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

     // Paid for a month: nothing on the dashboard
     await page.goto('/dashboard')
     await expect(page.getByText('Best sellers').first()).toBeVisible()
     await expect(page.getByTestId('plan-notice')).toHaveCount(0)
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
