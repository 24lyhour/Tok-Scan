/**
 * Menu design (templates, decided 2026-11-30): one free template on the free trial; tok-scan staff
 * unlock the others by setting the plan in the console; then the owner can choose them.
 */
import { expect, type Page, test } from '@playwright/test'

import { apiLogin } from '../helpers/api-login'
import {
     createTestRestaurant,
     ensureTestSuperAdmin,
     resetTestOwner,
     testOwner,
     testSuperAdmin,
} from '../helpers/test-owner'
import { noisyPng } from '../helpers/png'

test.describe.configure({ mode: 'serial' })

let orgId = 0

test.beforeAll(async () => {
     await ensureTestSuperAdmin()
     await resetTestOwner()
     orgId = await createTestRestaurant()
})

const card = (page: Page, name: string) => page.getByRole('listitem', { name, exact: true })

/** Open the page and wait until its code has loaded (a fresh dev server compiles it first) */
async function openDesign(page: Page) {
     await page.goto('/menu/design')
     await page.waitForLoadState('networkidle')
}

test('on the free trial: 6 designs, Pure Élégance is current, the others are locked', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu')
     // From the sidebar; then it's the one highlighted item (not "Menu Management")
     const sidebar = page.getByRole('navigation').first()
     await sidebar.getByRole('link', { name: 'Menu design' }).click()
     await expect(page).toHaveURL(/\/menu\/design$/)
     await expect(sidebar.getByRole('link', { name: 'Menu design' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     await expect(sidebar.getByRole('link', { name: 'Menu Management' })).not.toHaveAttribute(
          'aria-current',
          'page',
     )

     for (const name of [
          'Pure Élégance',
          'Maison Luxe',
          'Minimal Atelier',
          'Rustic Harvest',
          'Urban Bites',
          'Grand Hospitality',
     ]) {
          await expect(card(page, name)).toBeVisible()
     }
     await expect(card(page, 'Pure Élégance')).toContainText('Current design')
     await expect(card(page, 'Maison Luxe')).toContainText('Available from the Growth plan')
     await expect(
          card(page, 'Maison Luxe').getByRole('button', { name: 'Use this design' }),
     ).toHaveCount(0)
})

test('Preview opens the design full page in a new tab (also a locked one)', async ({ page }) => {
     await apiLogin(page, testOwner)
     await openDesign(page)
     const [tab] = await Promise.all([
          page.context().waitForEvent('page'),
          card(page, 'Urban Bites').getByRole('link', { name: 'Preview' }).click(),
     ])
     await tab.waitForLoadState()
     await expect(tab).toHaveURL(/\/menu\/design\/preview\?template=urban-bites$/)
     await expect(tab.getByText('Preview · Urban Bites')).toBeVisible()
     // The restaurant's own name; sample dishes until it adds its own
     await expect(tab.getByRole('heading', { level: 1, name: 'E2E Bistro' })).toBeVisible()
     await expect(tab.getByRole('heading', { name: 'Iced Coffee' })).toBeVisible()
     await tab.close()
})

test('a super-admin unlocks them by setting the plan to Growth', async ({ page }) => {
     await apiLogin(page, testSuperAdmin)
     await page.goto(`/console/organizations/${orgId}/edit`)
     await page.getByLabel('Plan').selectOption('growth')
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(page).toHaveURL(new RegExp(`/console/organizations\\?org=${orgId}$`))
     await expect(page.locator('aside').filter({ hasText: 'Verification' })).toContainText('Growth')
})

test('on Growth the owner can choose any design — and it is saved', async ({ page }) => {
     await apiLogin(page, testOwner)
     const maison = card(page, 'Maison Luxe')
     // Retry the whole step if the click came before the page was ready (no save request sent)
     await expect(async () => {
          await openDesign(page)
          if ((await maison.getByText('Current design').count()) > 0) return
          const saved = page.waitForResponse(
               (r) => r.request().method() === 'POST' && r.url().endsWith('/menu/design'),
               { timeout: 15_000 },
          )
          await maison.getByRole('button', { name: 'Use this design' }).click({ timeout: 5000 })
          await saved
     }).toPass({ timeout: 60_000 })
     // The truth is the server: after a reload it's still the current design
     await page.reload()
     await expect(maison).toContainText('Current design')
})

test('Settings → Restaurant profile: logo, description and social links for the whole restaurant', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     await page.getByRole('navigation').first().getByRole('link', { name: 'Settings' }).click()
     await expect(page).toHaveURL(/\/settings\/profile$/)
     await page.waitForLoadState('networkidle')

     await page.getByLabel('Description (English)').fill('Modern Khmer kitchen')
     await page.getByLabel('TikTok').fill('not a link!')
     await page.getByRole('button', { name: 'Save changes' }).click()
     // Checked before sending; nothing saved
     await expect(page.getByText('Enter a link (https://…) or an @handle.')).toBeVisible()

     await page.getByLabel('TikTok').fill('')
     await page.getByLabel('Instagram').fill('@e2ebistro')
     // Logo: pick it in the media library (uploaded there)
     await page.getByRole('button', { name: 'Choose' }).first().click()
     const library = page.getByRole('dialog', { name: 'Media library' })
     await library.getByLabel('Upload photo').setInputFiles({
          name: 'bistro-logo.png',
          mimeType: 'image/png',
          buffer: Buffer.from(
               'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
               'base64',
          ),
     })
     await library.getByRole('button', { name: 'Use this photo' }).click()
     await expect(library).toBeHidden()
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(
          page.getByRole('region', { name: 'Notifications' }).getByText('Changes saved'),
     ).toBeVisible()
     await page.reload()
     await expect(page.getByLabel('Instagram')).toHaveValue('@e2ebistro')
     // The logo now shows in the organization switcher (not the initials)
     await expect(page.locator('aside img[src*="bistro-logo"]').first()).toBeVisible()
})

test('Menu design → Profile: shows the restaurant profile, edits branch info; the preview shows both', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/design')
     await page.getByRole('link', { name: 'Profile' }).click()
     await expect(page).toHaveURL(/\/menu\/design\?tab=profile$/)
     await page.waitForLoadState('networkidle')

     // The organization part comes from Settings (read-only here)
     await expect(page.getByText('Modern Khmer kitchen')).toBeVisible()
     await expect(page.getByText(/Social links:\s*Instagram/)).toBeVisible()
     await expect(page.getByRole('link', { name: 'Edit in Settings' })).toHaveAttribute(
          'href',
          '/settings/profile',
     )

     await page.getByRole('button', { name: 'Edit branch info' }).click()
     const drawer = page.getByRole('dialog', { name: 'Edit branch info' })
     await drawer.getByLabel('Phone').fill('012 345 678')
     await drawer.getByLabel('Wi-Fi name').fill('Bistro-Guest')
     await drawer.getByLabel('Wi-Fi password').fill('amok2026')
     await drawer.getByRole('button', { name: 'Save branch info' }).click()
     await expect(drawer).toBeHidden()
     await expect(page.getByText('+85512345678')).toBeVisible()

     const [tab] = await Promise.all([
          page.context().waitForEvent('page'),
          page.getByRole('link', { name: 'Preview' }).click(),
     ])
     await tab.waitForLoadState()
     await expect(tab.getByText('Modern Khmer kitchen')).toBeVisible()
     await expect(tab.getByText('Bistro-Guest')).toBeVisible()
     await expect(tab.getByText('amok2026')).toBeVisible()
     await expect(tab.getByRole('button', { name: 'Copy' })).toBeVisible()
     await expect(tab.getByRole('link', { name: 'Call' })).toHaveAttribute(
          'href',
          'tel:+85512345678',
     )
     await expect(tab.getByRole('link', { name: 'Instagram' })).toHaveAttribute(
          'href',
          'https://instagram.com/e2ebistro',
     )
     await tab.close()
})

test('Settings → Guest menu: default design, language and Riel prices; the preview follows', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     // Riel prices are on by default
     await page.goto('/menu/design/preview')
     await expect(page.getByText(/≈ KHR/).first()).toBeVisible()

     await page.goto('/settings/profile')
     await page.getByRole('link', { name: 'Guest menu' }).click()
     await expect(page).toHaveURL(/\/settings\/menu$/)
     await page.waitForLoadState('networkidle')

     await page.getByLabel('Design').selectOption('urban-bites')
     await page.getByRole('radio', { name: 'ខ្មែរ' }).click()
     await page.getByRole('switch', { name: 'Show prices in Riel too' }).click()
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(
          page.getByRole('region', { name: 'Notifications' }).getByText('Changes saved'),
     ).toBeVisible()

     // Same design in Menu design
     await page.goto('/menu/design')
     await expect(card(page, 'Urban Bites')).toContainText('Current design')

     // The preview without ?template= shows the default design, in Khmer, USD only
     await page.goto('/menu/design/preview')
     await expect(page.getByText('Preview · Urban Bites')).toBeVisible()
     await expect(page.getByRole('button', { name: 'ចម្លង' })).toBeVisible()
     await expect(page.getByText(/≈ KHR/)).toHaveCount(0)
})

test('photos over 1 MB upload fine (limit 2 MB); bigger ones get a clear message', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/profile')
     await page.waitForLoadState('networkidle')
     await page
          .getByRole('button', { name: /Choose|Replace/ })
          .nth(1)
          .click()
     const library = page.getByRole('dialog', { name: 'Media library' })

     // ~3 MB: refused before uploading
     await library.getByLabel('Upload photo').setInputFiles({
          name: 'too-big.png',
          mimeType: 'image/png',
          buffer: noisyPng(3 * 1024 * 1024),
     })
     await expect(library.getByRole('alert')).toContainText('2 MB or smaller')

     // ~1.5 MB: over Next's default 1 MB, within ours
     await library.getByLabel('Upload photo').setInputFiles({
          name: 'big-cover.png',
          mimeType: 'image/png',
          buffer: noisyPng(1.5 * 1024 * 1024),
     })
     await expect(library.getByRole('button', { name: 'big cover' })).toHaveAttribute(
          'aria-pressed',
          'true',
     )
     await library.getByRole('button', { name: 'Use this photo' }).click()
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(
          page.getByRole('region', { name: 'Notifications' }).getByText('Changes saved'),
     ).toBeVisible()
})
