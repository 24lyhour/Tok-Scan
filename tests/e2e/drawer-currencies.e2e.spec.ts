/**
 * Cash drawer amounts (decided 2026-12-16): every amount starts empty and must be typed, even 0 —
 * a cashier who forgets one sees an alert, not a drawer opened with $0. Settings → Shifts &
 * accounting → Cash drawer sets the currencies a branch counts; one switched off is hidden when
 * opening, counting and paying in / out. At least one stays on.
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

let outletId = 0

test.beforeAll(async () => {
     await resetTestOwner()
     const orgId = await createTestRestaurant()
     const payload = await getPayload({ config })
     const { docs } = await payload.find({
          collection: 'outlets',
          where: { tenant: { equals: orgId } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     outletId = docs[0]!.id
})

/** Settings → Shifts & accounting: Dollars / Riel on or off, then Save */
async function setDrawerCurrencies(page: Page, usd: boolean, khr: boolean) {
     await page.goto('/settings/shifts')
     const card = page.getByTestId('drawer-currencies')
     for (const [name, on] of [
          ['Dollars ($)', usd],
          ['Riel (៛)', khr],
     ] as const) {
          const toggle = card.getByRole('switch', { name })
          if ((await toggle.isChecked()) !== on) await toggle.click()
     }
     await page.getByRole('button', { name: 'Save changes' }).click()
}

test('open drawer: empty amounts are refused with an alert; 0 must be typed', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/billing/drawer')
     await page.getByRole('button', { name: 'Open drawer' }).click()
     const dialog = page.getByRole('dialog', { name: 'Open the cash drawer' })
     const usd = dialog.getByLabel('Starting cash (float, USD)')
     const khr = dialog.getByLabel('Starting Riel (float, KHR)')
     // Both start empty — nothing is filled in for the cashier
     await expect(usd).toHaveValue('')
     await expect(khr).toHaveValue('')

     // Nothing typed: the button stays off and a note says why
     const openButton = dialog.getByRole('button', { name: 'Open drawer' })
     const hint = dialog.getByText(
          'Fill in every amount before you go on. Type 0 if there is none.',
     )
     await expect(openButton).toBeDisabled()
     await expect(hint).toBeVisible()

     // Only dollars typed: Riel still missing
     await usd.fill('20')
     await expect(openButton).toBeDisabled()
     await expect(hint).toBeVisible()

     // 0 typed for Riel: it opens
     await khr.fill('0')
     await expect(hint).toHaveCount(0)
     await openButton.click()
     await expect(page.getByText('Cash drawer opened')).toBeVisible()

     // Close it again: the count starts empty and is required too
     await page.getByRole('button', { name: 'Close drawer' }).click()
     const count = page.getByRole('dialog', { name: /Close/ })
     await count.getByRole('button', { name: 'Type totals' }).click()
     await expect(count.getByRole('button', { name: 'Close drawer' })).toBeDisabled()
     await expect(
          count.getByText('Fill in every amount before you go on. Type 0 if there is none.'),
     ).toBeVisible()
     await count.getByLabel('Counted dollars (USD)').fill('20')
     await count.getByLabel('Counted Riel (KHR)').fill('0')
     await count.getByRole('button', { name: 'Close drawer' }).click()
     await expect(page.getByRole('heading', { name: 'Your cash drawer is closed' })).toBeVisible()
})

test('settings: a branch that counts dollars only never sees Riel in its drawer', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     try {
          // Both off can't be saved
          await setDrawerCurrencies(page, false, false)
          await expect(page.getByText('Keep at least one currency on.')).toBeVisible()

          await setDrawerCurrencies(page, true, false)
          await expect(page.getByText('Changes saved')).toBeVisible()

          await page.goto('/billing/drawer')
          await page.getByRole('button', { name: 'Open drawer' }).click()
          const dialog = page.getByRole('dialog', { name: 'Open the cash drawer' })
          await expect(dialog.getByLabel('Starting cash (float, USD)')).toBeVisible()
          await expect(dialog.getByLabel('Starting Riel (float, KHR)')).toHaveCount(0)
          await dialog.getByLabel('Starting cash (float, USD)').fill('15')
          await dialog.getByRole('button', { name: 'Open drawer' }).click()
          await expect(page.getByText('Cash drawer opened')).toBeVisible()

          // Pay in / out: dollars only, no currency to choose
          await page.getByRole('button', { name: 'Pay in / out' }).click()
          const move = page.getByRole('dialog', { name: 'Pay in / pay out' })
          await expect(move.getByRole('radio', { name: 'Riel (៛)' })).toHaveCount(0)
          await move.getByRole('button', { name: 'Cancel' }).click()

          // The count: dollars only
          await page.getByRole('button', { name: 'Close drawer' }).click()
          const count = page.getByRole('dialog', { name: /Close/ })
          await count.getByRole('button', { name: 'Type totals' }).click()
          await expect(count.getByLabel('Counted Riel (KHR)')).toHaveCount(0)
          await count.getByLabel('Counted dollars (USD)').fill('15')
          await count.getByRole('button', { name: 'Close drawer' }).click()
          await expect(
               page.getByRole('heading', { name: 'Your cash drawer is closed' }),
          ).toBeVisible()
     } finally {
          // Back to both, for the other specs
          const payload = await getPayload({ config })
          await payload.update({
               collection: 'outlets',
               id: outletId,
               data: { cashDrawer: { usd: true, khr: true } },
               overrideAccess: true,
          })
     }
})
