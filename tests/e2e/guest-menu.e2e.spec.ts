/**
 * Module 1, step 1: a guest scans a table's QR code → the restaurant's menu for that table,
 * in the guest's language. An old code gets a friendly message; an unknown restaurant a 404.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { createTestRestaurant, resetTestOwner, testRestaurant } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

/** The QR code link of the test restaurant's table T01 (createTestRestaurant: key e2ekey01) */
const tableUrl = `/r/${testRestaurant.slug}/t/T01?k=e2ekey01`

test.beforeAll(async () => {
     await resetTestOwner()
     const orgId = await createTestRestaurant()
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
