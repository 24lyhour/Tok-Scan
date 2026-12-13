/**
 * More outlets (Module 14 §7.3, guide p.24): an owner on Growth (3 outlets) creates a second outlet
 * from the switcher, works in it, switches back, and — all 3 used — is offered an upgrade instead.
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
     await resetTestOwner()
     const organizationId = await createTestRestaurant()
     const payload = await getPayload({ config })
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: { plan: 'growth', status: 'active' },
          overrideAccess: true,
     })
})

test.afterAll(async () => {
     await resetTestOwner()
})

const switcher = (page: Page) => page.getByRole('button', { name: 'Switch organization or outlet' })

async function createOutlet(page: Page, name: string) {
     await switcher(page).click()
     await page.getByRole('button', { name: /^Create outlet/ }).click()
     const form = page.getByRole('dialog', { name: 'Create outlet' })
     // Nothing is copied unless ticked
     const copyFrom = form.getByTestId('copy-from')
     await expect(copyFrom).toContainText('Copy from')
     await expect(copyFrom.getByRole('checkbox', { name: /Settings/ })).not.toBeChecked()
     await copyFrom.getByRole('checkbox', { name: /Settings/ }).check()
     await form.getByLabel('Outlet name').fill(name)
     await form.getByLabel('Address').fill('Street 99, Phnom Penh')
     await form.getByRole('button', { name: 'Create outlet' }).click()
     await expect(page.getByText(`${name} is ready and you are working in it.`)).toBeVisible()
}

test('an owner on Growth creates outlets, switches between them, then is offered an upgrade', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     await expect(switcher(page)).toContainText('Main · 1 of 1 outlets')

     // Growth allows 3: "Create outlet · 1 / 3 used"
     await switcher(page).click()
     await expect(page.getByRole('button', { name: /^Create outlet/ })).toContainText('1 / 3 used')
     await page.keyboard.press('Escape')

     await createOutlet(page, 'Riverside')
     await expect(switcher(page)).toContainText('Riverside · 2 of 2 outlets')

     // Back to the first outlet: every page now shows Main again
     await switcher(page).click()
     await page.getByRole('button', { name: /^Main/ }).click()
     await expect(page.getByText('Now working in Main')).toBeVisible()
     await expect(switcher(page)).toContainText('Main · 1 of 2 outlets')

     // The third and last of the plan, then: upgrade instead of "Create outlet"
     await createOutlet(page, 'BKK1')
     await expect(switcher(page)).toContainText('BKK1 · 3 of 3 outlets')
     await switcher(page).click()
     await expect(page.getByRole('button', { name: /^Create outlet/ })).toHaveCount(0)
     const upgrade = page.getByRole('link', { name: /Upgrade for more outlets/ })
     await expect(upgrade).toContainText('3 / 3 used')
     await upgrade.click()
     await expect(page).toHaveURL(/\/settings\/billing/)
})
