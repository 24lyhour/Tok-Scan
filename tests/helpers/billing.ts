import { expect, type Page } from '@playwright/test'

/**
 * Open the branch's cash drawer with `float` dollars (Billing → Cash drawer). Cash payments need an
 * open drawer (Module 3 spec §4).
 */
export async function openCashDrawer(page: Page, float: string) {
     await page.goto('/billing/drawer')
     await page.waitForLoadState('networkidle')
     await page.getByRole('button', { name: 'Open drawer' }).click()
     const dialog = page.getByRole('dialog', { name: 'Open the cash drawer' })
     await dialog.getByLabel('Starting cash (float, USD)').fill(float)
     await dialog.getByRole('button', { name: 'Open drawer' }).click()
     await expect(page.getByText('Cash drawer opened')).toBeVisible()
}
