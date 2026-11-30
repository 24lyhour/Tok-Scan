/**
 * Menu (Module 8, guide p.9): an owner builds the menu — category → dish with options → sold out —
 * and the rules hold (a category with dishes can't be deleted).
 */
import { expect, test } from '@playwright/test'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
     await resetTestOwner()
     await createTestRestaurant()
})

test('an owner builds the menu: category, dish with options, sold out', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu')
     await expect(page.getByRole('heading', { name: 'Add your first dish' })).toBeVisible()

     // 1. A category (form drawer on the right, the default)
     await page.getByRole('button', { name: 'Add category' }).first().click()
     const categoryModal = page.getByRole('dialog', { name: 'Add category' })
     await categoryModal.getByLabel(/^Name \(English\)/).fill('Khmer Classics')
     await categoryModal.getByLabel('Khmer name').fill('ម្ហូបខ្មែរ')
     await categoryModal.getByRole('button', { name: 'Save' }).click()
     await expect(categoryModal).toBeHidden()
     await expect(page.getByRole('link', { name: /Khmer Classics/ })).toBeVisible()

     // 2. A dish with a "pick one" option group (drawer)
     await page.getByRole('button', { name: 'Add dish' }).first().click()
     const drawer = page.getByRole('dialog', { name: 'Add dish' })
     await drawer.getByLabel(/^Dish name \(English\)/).fill('Fish Amok')
     // The only category is already chosen — no empty "Choose a category"
     await expect(drawer.getByLabel(/^Category/).locator('option:checked')).toHaveText(
          'Khmer Classics',
     )
     await drawer.getByLabel(/^Price \(USD\)/).fill('6.5')
     await expect(drawer.getByText('≈ KHR 26,700')).toBeVisible()
     await drawer.getByRole('button', { name: 'Add option group' }).click()
     await drawer.getByLabel('Group name 1').fill('Portion')
     await drawer.getByLabel('Choice 1').fill('Regular')
     await drawer.getByRole('button', { name: 'Add choice' }).click()
     await drawer.getByLabel('Choice 2').fill('Large')
     await drawer.getByLabel('Extra (USD) 2').fill('1.5')
     await drawer.getByRole('button', { name: 'Save dish' }).click()
     await expect(drawer).toBeHidden()

     const row = page.getByRole('row', { name: /Fish Amok/ })
     await expect(row).toContainText('$6.50')
     await expect(row).toContainText('Active')

     // 3. Sold out with one tap — no drawer
     await row.getByRole('switch', { name: /Available for ordering/ }).click()
     await expect(row).toContainText('Sold out')

     // 4. Editing keeps the option groups
     await row.getByRole('button', { name: 'Edit Fish Amok' }).click()
     const edit = page.getByRole('dialog', { name: 'Edit dish' })
     await expect(edit.getByLabel('Group name 1')).toHaveValue('Portion')
     await expect(edit.getByLabel('Extra (USD) 2')).toHaveValue('1.5')
     // A long form is "persistent": Esc doesn't close it (no lost typing); Cancel does
     await page.keyboard.press('Escape')
     await expect(edit).toBeVisible()
     await edit.getByRole('button', { name: 'Cancel' }).click()
     await expect(edit).toBeHidden()
})

test('a category with dishes can’t be deleted', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu')
     await page.getByRole('button', { name: 'Delete · Khmer Classics' }).click()
     const confirm = page.getByRole('alertdialog')
     await expect(confirm).toContainText('Move or delete its dishes first.')
     await expect(confirm.getByRole('button', { name: 'Delete' })).toHaveCount(0)
})

test('the dashboard checklist ticks "Add menu items"', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     const item = page.getByRole('listitem').filter({ hasText: /menu/i }).first()
     await expect(item.getByRole('link', { name: 'Add menu' })).toHaveCount(0)
})
