/**
 * Menu (Module 8, guide p.9): an owner builds the menu — category → dish with options → sold out —
 * and the rules hold (a category with dishes can't be deleted).
 */
import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'
import sharp from 'sharp'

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
     await page.getByRole('button', { name: 'Add Products' }).first().click()
     const drawer = page.getByRole('dialog', { name: 'Add Products' })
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

test('Products: Export to Excel downloads every dish in the import columns', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/products')
     const download = page.waitForEvent('download')
     await page.getByRole('button', { name: 'Export to Excel' }).click()
     const file = await download
     expect(file.suggestedFilename()).toMatch(/^tok-scan-menu-\d{4}-\d{2}-\d{2}\.xlsx$/)

     const ExcelJS = (await import('exceljs')).default
     const book = new ExcelJS.Workbook()
     await book.xlsx.readFile(await file.path())
     const sheet = book.worksheets[0]!
     expect(sheet.getRow(1).getCell(1).value).toBe('Category')
     expect(sheet.getRow(1).getCell(2).value).toBe('Name (English)')
     const dish = sheet.getRow(2)
     expect(dish.getCell(1).value).toBe('Khmer Classics')
     expect(dish.getCell(2).value).toBe('Fish Amok')
     expect(dish.getCell(5).value).toBe(6.5)
})

test('the dashboard checklist ticks "Add menu items"', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/dashboard')
     const item = page.getByRole('listitem').filter({ hasText: /menu/i }).first()
     await expect(item.getByRole('link', { name: 'Add menu' })).toHaveCount(0)
})

test('the sidebar opens the Categories and Products pages', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu')
     const sidebar = page.getByRole('navigation').first()

     await sidebar.getByRole('link', { name: 'Categories' }).click()
     await expect(page).toHaveURL(/\/menu\/categories$/)
     await expect(sidebar.getByRole('link', { name: 'Categories' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     const row = page.getByRole('row', { name: /Khmer Classics/ })
     await expect(row).toContainText('ម្ហូបខ្មែរ')
     // "1 dish" opens the Products page filtered to that category
     await row.getByRole('link', { name: /1 dish/ }).click()
     await expect(page).toHaveURL(/\/menu\/products\?category=\d+$/)
     await expect(sidebar.getByRole('link', { name: 'Products' })).toHaveAttribute(
          'aria-current',
          'page',
     )
     await expect(page.getByRole('row', { name: /Fish Amok/ })).toBeVisible()
     await expect(page.getByLabel('Category')).toHaveValue(/\d+/)
})

test('menus: add Lunch with a schedule; a category only in Lunch', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu')
     await page.waitForLoadState('networkidle')
     const bar = page.getByRole('region', { name: 'Menus' })
     await expect(bar.getByRole('button', { name: /Add menu/ })).toContainText('0/3')

     await bar.getByRole('button', { name: /Add menu/ }).click()
     const form = page.getByRole('dialog', { name: 'Add menu' })
     await form.getByLabel(/^Name \(English\)/).fill('Lunch')
     await form.getByRole('button', { name: 'Save menu' }).click()
     await expect(form).toBeHidden()
     // The first menu is the default (★); its schedule shows on the chip
     const lunch = bar.getByRole('link', { name: /Lunch/ })
     await expect(lunch).toContainText('11:00–14:30')
     await expect(bar.getByRole('button', { name: /Add menu/ })).toContainText('1/3')

     // In the Lunch menu, a new category starts ticked in Lunch
     await lunch.click()
     await expect(page).toHaveURL(/\?menu=\d+$/)
     await page.getByRole('button', { name: 'Add category' }).first().click()
     const category = page.getByRole('dialog', { name: 'Add category' })
     await expect(category.getByRole('button', { name: 'Lunch' })).toHaveAttribute(
          'aria-pressed',
          'true',
     )
     await category.getByLabel(/^Name \(English\)/).fill('Noodles')
     await category.getByRole('button', { name: 'Save' }).click()
     await expect(category).toBeHidden()

     // Categories page: Noodles is only in Lunch
     await page.goto('/menu/categories')
     await expect(page.getByRole('row', { name: /Noodles/ })).toContainText('Lunch')
     // The first menu takes every existing category (membership is explicit from then on)
     await expect(page.getByRole('row', { name: /Khmer Classics/ })).toContainText('Lunch')
})

/** A tiny real PNG (1×1, green) */
const PNG = Buffer.from(
     'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
     'base64',
)

test('media library: upload a photo once, pick it for a product', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/products')
     await page.waitForLoadState('networkidle')
     await page
          .getByRole('row', { name: /Fish Amok/ })
          .getByRole('button', { name: 'Edit Fish Amok' })
          .click()
     const drawer = page.getByRole('dialog', { name: 'Edit dish' })
     await drawer.getByRole('button', { name: 'Choose photo' }).click()

     const library = page.getByRole('dialog', { name: 'Media library' })
     await expect(library.getByText('No photos yet. Upload your first one.')).toBeVisible()
     await library.getByLabel('Upload photo').setInputFiles({
          name: 'fish-amok.png',
          mimeType: 'image/png',
          buffer: PNG,
     })
     // The new photo is added first and already selected
     const photo = library.getByRole('button', { name: 'fish amok' })
     await expect(photo).toHaveAttribute('aria-pressed', 'true')
     // A non-image is refused
     await library.getByLabel('Upload photo').setInputFiles({
          name: 'menu.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('x'),
     })
     await expect(library.getByRole('alert')).toContainText('Use a JPG, PNG or WebP image.')

     await library.getByRole('button', { name: 'Use this photo' }).click()
     await expect(library).toBeHidden()
     await drawer.getByRole('button', { name: 'Save dish' }).click()
     await expect(drawer).toBeHidden()
     const row = page.getByRole('row', { name: /Fish Amok/ })
     await expect(row.locator('img')).toHaveAttribute('src', /fish-amok/)

     // Searching the library finds it again
     await page.getByRole('button', { name: 'Add Products' }).click()
     const add = page.getByRole('dialog', { name: 'Add Products' })
     await add.getByRole('button', { name: 'Choose photo' }).click()
     await library.getByPlaceholder('Search photos').fill('amok')
     await expect(library.getByRole('button', { name: 'fish amok' })).toBeVisible()
     await library.getByPlaceholder('Search photos').fill('noodle')
     await expect(library.getByText('No photos match.')).toBeVisible()

     // A big phone photo (several MB, 3000 px): made smaller in the browser, then uploaded
     const big = await sharp({
          create: {
               width: 3000,
               height: 2000,
               channels: 3,
               background: '#808080',
               noise: { type: 'gaussian', mean: 128, sigma: 40 },
          },
     })
          .jpeg({ quality: 92 })
          .toBuffer()
     expect(big.length).toBeGreaterThan(2 * 1024 * 1024)
     expect(big.length).toBeLessThan(10 * 1024 * 1024)
     await library.getByPlaceholder('Search photos').fill('')
     await library.getByLabel('Upload photo').setInputFiles({
          name: 'phone-photo.jpg',
          mimeType: 'image/jpeg',
          buffer: big,
     })
     const uploaded = library.getByRole('button', { name: 'phone photo' })
     await expect(uploaded).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 })
     const width = await uploaded.locator('img').evaluate(async (img: HTMLImageElement) => {
          await img.decode().catch(() => undefined)
          return img.naturalWidth
     })
     expect(width).toBeLessThanOrEqual(2000)

     // Over 10 MB: refused before anything is sent
     await library.getByLabel('Upload photo').setInputFiles({
          name: 'huge.jpg',
          mimeType: 'image/jpeg',
          buffer: Buffer.alloc(11 * 1024 * 1024, 1),
     })
     await expect(library.getByRole('alert')).toContainText('The image must be 10 MB or smaller.')
})

test('Export with photos is a .zip; importing it brings the photo onto the new dish', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/products')
     const download = page.waitForEvent('download')
     await page.getByRole('button', { name: 'Export to Excel' }).click()
     const file = await download
     expect(file.suggestedFilename()).toMatch(/^tok-scan-menu-\d{4}-\d{2}-\d{2}\.zip$/)

     // Inside: the spreadsheet and Fish Amok's photo, named in its Photo column
     const JSZip = (await import('jszip')).default
     const ExcelJS = (await import('exceljs')).default
     const zip = await JSZip.loadAsync(await readFile(await file.path()))
     const sheetName = Object.keys(zip.files).find((n) => n.endsWith('.xlsx'))!
     const photoPath = Object.keys(zip.files).find((n) => /^photos\/\d+-fish-amok\.png$/.test(n))
     expect(photoPath).toBeTruthy()
     const book = new ExcelJS.Workbook()
     await book.xlsx.load(await zip.file(sheetName)!.async('arraybuffer'))
     const sheet = book.worksheets[0]!
     expect(sheet.getRow(1).getCell(10).value).toBe('Photo')
     let amok = 0
     sheet.eachRow((row, i) => {
          if (row.getCell(2).value === 'Fish Amok') amok = i
     })
     expect(sheet.getRow(amok).getCell(10).value).toBe(photoPath)

     // The same file as a new dish (renamed), imported back with its photo
     sheet.getRow(amok).getCell(2).value = 'Fish Amok Deluxe'
     zip.file(sheetName, Buffer.from(await book.xlsx.writeBuffer()))
     await page.getByRole('button', { name: 'Import from Excel' }).click()
     const dialog = page.getByRole('dialog', { name: 'Import dishes from Excel' })
     await dialog.getByLabel('Choose file').setInputFiles({
          name: 'menu.zip',
          mimeType: 'application/zip',
          buffer: await zip.generateAsync({ type: 'nodebuffer' }),
     })
     await expect(dialog).toContainText('1 photo will be added')
     await dialog.getByRole('button', { name: 'Import 1 dish' }).click()
     await expect(dialog).toBeHidden({ timeout: 30_000 })
     const row = page.getByRole('row', { name: /Fish Amok Deluxe/ })
     await expect(row.locator('img')).toHaveAttribute('src', /fish-amok/)
})

test('categories page: hide a category, status tabs and search', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/categories')
     await page.waitForLoadState('networkidle')
     const tabs = page.getByRole('navigation', { name: 'Status' })

     // Hide "Noodles" (edit drawer → Hide from guests)
     await page
          .getByRole('row', { name: /Noodles/ })
          .getByRole('button', { name: /Rename/ })
          .click()
     const form = page.getByRole('dialog', { name: 'Rename category' })
     await form.getByRole('switch', { name: 'Hide from guests' }).click()
     await form.getByRole('button', { name: 'Save' }).click()
     await expect(form).toBeHidden()
     // Every form drawer confirms with a toast
     await expect(
          page.getByRole('region', { name: 'Notifications' }).getByText('Changes saved'),
     ).toBeVisible()
     await expect(page.getByRole('row', { name: /Noodles/ })).toContainText('Hidden')
     await expect(page.getByRole('row', { name: /Khmer Classics/ })).toContainText('Active')

     // Hidden tab: only Noodles
     await tabs.getByRole('link', { name: /Hidden/ }).click()
     await expect(page).toHaveURL(/tab=hidden/)
     await expect(page.getByRole('row', { name: /Noodles/ })).toBeVisible()
     await expect(page.getByRole('row', { name: /Khmer Classics/ })).toHaveCount(0)

     // Search (any language) on All
     await tabs.getByRole('link', { name: /All/ }).click()
     await expect(page).toHaveURL(/\/menu\/categories$/)
     await page.getByPlaceholder('Search categories').fill('ម្ហូប')
     await page.getByPlaceholder('Search categories').press('Enter')
     await expect(page.getByRole('row', { name: /Khmer Classics/ })).toBeVisible()
     await expect(page.getByRole('row', { name: /Noodles/ })).toHaveCount(0)
     await page.getByPlaceholder('Search categories').fill('pizza')
     await page.getByPlaceholder('Search categories').press('Enter')
     await expect(page.getByText('No categories match.')).toBeVisible()

     // Menu Management (in the Lunch menu) marks it Hidden too
     await page.goto('/menu')
     await page.getByRole('region', { name: 'Menus' }).getByRole('link', { name: /Lunch/ }).click()
     await expect(page.getByRole('link', { name: /Noodles/ })).toContainText('Hidden')
})

test('menus page: every menu in a table; add, make default, filter, search', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu')
     // From the Menus bar → the table of all menus
     await page.getByRole('link', { name: 'View all menus' }).click()
     await expect(page).toHaveURL(/\/menu\/menus$/)
     const sidebar = page.getByRole('navigation').first()
     await expect(sidebar.getByRole('link', { name: 'Menus', exact: true })).toHaveAttribute(
          'aria-current',
          'page',
     )
     const lunch = page.getByRole('row', { name: /Lunch/ })
     await expect(lunch).toContainText('11:00–14:30')
     await expect(lunch).toContainText('Default menu')

     // Add "Dinner" from the table
     await page.getByRole('button', { name: /Add menu/ }).click()
     const form = page.getByRole('dialog', { name: 'Add menu' })
     await form.getByLabel(/^Name \(English\)/).fill('Dinner')
     await form.getByRole('radio', { name: 'All day, every day' }).click()
     await form.getByRole('button', { name: 'Save menu' }).click()
     await expect(form).toBeHidden()
     const dinner = page.getByRole('row', { name: /Dinner/ })
     await expect(dinner).toContainText('All day')

     // Make Dinner the default: Lunch loses it
     await dinner.getByRole('button', { name: 'Make default' }).click()
     await expect(dinner).toContainText('Default menu')
     await expect(lunch.getByRole('button', { name: 'Make default' })).toBeVisible()

     // Tabs add up; search finds one
     const tabs = page.getByRole('navigation', { name: 'Status' })
     await expect(tabs.getByRole('link', { name: /All/ })).toContainText('2')
     await page.getByPlaceholder('Search menus').fill('din')
     await page.getByPlaceholder('Search menus').press('Enter')
     await expect(page.getByRole('row', { name: /Dinner/ })).toBeVisible()
     await expect(page.getByRole('row', { name: /Lunch/ })).toHaveCount(0)
})

test('Menu Management: "All menus" lists the menus as a table; a menu shows its categories', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu')
     await page.waitForLoadState('networkidle')
     // The table of menus
     await expect(page.getByRole('row', { name: /Lunch/ })).toContainText('11:00–14:30')
     await expect(page.getByRole('row', { name: /Dinner/ })).toBeVisible()
     // Opening a menu from the table shows its categories
     await page.getByRole('row', { name: /Lunch/ }).getByRole('link', { name: 'Lunch' }).click()
     await expect(page).toHaveURL(/\/menu\?menu=\d+$/)
     await expect(page.getByRole('link', { name: /Noodles/ })).toBeVisible()
     // The category form shows "Show in menus" (ticked: the menu being viewed)
     await page.getByRole('button', { name: 'Add category' }).first().click()
     const form = page.getByRole('dialog', { name: 'Add category' })
     await expect(form.getByText('Show in menus')).toBeVisible()
     await expect(form.getByRole('button', { name: 'Lunch' })).toHaveAttribute(
          'aria-pressed',
          'true',
     )
})

test("menu drawer: pick the menu's categories and the tables that always show it", async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/menus')
     await page.waitForLoadState('networkidle')
     await page
          .getByRole('row', { name: /Lunch/ })
          .getByRole('button', { name: /Edit menu/ })
          .click()
     const form = page.getByRole('dialog', { name: 'Edit menu' })

     // Categories in this menu: Noodles is ticked (it's in Lunch); tick Drinks too
     const categories = form.getByRole('group', { name: 'Categories in this menu' })
     await expect(categories.getByRole('button', { name: 'Noodles' })).toHaveAttribute(
          'aria-pressed',
          'true',
     )
     // Tables: T01 always shows Lunch
     const tables = form.getByRole('group', { name: 'Tables' })
     await tables.getByRole('button', { name: /^T0?1\b/ }).click()
     await form.getByRole('button', { name: 'Save menu' }).click()
     await expect(form).toBeHidden()
     await expect(page.getByRole('row', { name: /Lunch/ })).toContainText(/T0?1/)

     // Unticking Noodles from its only menu: saved; it is then in no menu (not spread elsewhere)
     await page
          .getByRole('row', { name: /Lunch/ })
          .getByRole('button', { name: /Edit menu/ })
          .click()
     await categories.getByRole('button', { name: 'Noodles' }).click()
     await form.getByRole('button', { name: 'Save menu' }).click()
     await expect(form).toBeHidden()
     await page.goto('/menu/categories')
     await expect(page.getByRole('row', { name: /Noodles/ })).toContainText('Not in any menu')
})

test('Products: tick dishes for a bulk Sold out, Available, Move to category and Delete', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/products')
     const amok = page.getByRole('row', { name: /Fish Amok(?! Deluxe)/ })
     const deluxe = page.getByRole('row', { name: /Fish Amok Deluxe/ })
     await page.getByRole('checkbox', { name: 'Select Fish Amok', exact: true }).check()
     await page.getByRole('checkbox', { name: 'Select Fish Amok Deluxe' }).check()
     const bar = page.getByRole('toolbar', { name: '2 dishes selected' })
     await expect(bar).toBeVisible()

     await bar.getByRole('button', { name: 'Sold out' }).click()
     await expect(page.getByText('2 dishes updated')).toBeVisible()
     await expect(bar).toBeHidden()
     await expect(amok).toContainText('Sold out')
     await expect(deluxe).toContainText('Sold out')

     // "Select all" ticks every dish in the list
     await page.getByRole('checkbox', { name: 'Select every dish in the list' }).check()
     await expect(page.getByRole('checkbox', { name: 'Select Fish Amok Deluxe' })).toBeChecked()
     await page.getByRole('toolbar').getByRole('button', { name: 'Available' }).click()
     await expect(amok).toContainText('Active')
     await expect(deluxe).toContainText('Active')

     await page.getByRole('checkbox', { name: 'Select Fish Amok Deluxe' }).check()
     await page
          .getByRole('toolbar')
          .getByLabel('Move to category')
          .selectOption({ label: 'Noodles' })
     await page.getByRole('toolbar').getByRole('button', { name: 'Move' }).click()
     await expect(deluxe).toContainText('Noodles')

     await page.getByRole('checkbox', { name: 'Select Fish Amok Deluxe' }).check()
     await page.getByRole('toolbar').getByRole('button', { name: 'Delete' }).click()
     const confirm = page.getByRole('alertdialog', { name: 'Delete 1 dish?' })
     await confirm.getByRole('button', { name: 'Delete' }).click()
     await expect(page.getByText('1 dish deleted')).toBeVisible()
     await expect(deluxe).toHaveCount(0)
     await expect(amok).toBeVisible()
})

test('Import the .zip again: a dish already on the menu without a photo gets it', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/menu/products')
     const download = page.waitForEvent('download')
     await page.getByRole('button', { name: 'Export to Excel' }).click()
     const zip = await readFile(await (await download).path())

     // Fish Amok loses its photo (like an earlier import without the photos)
     const amok = page.getByRole('row', { name: /Fish Amok(?! Deluxe)/ })
     await amok.getByRole('button', { name: 'Edit Fish Amok' }).click()
     const drawer = page.getByRole('dialog', { name: 'Edit dish' })
     await drawer.getByRole('button', { name: 'Remove photo' }).click()
     await drawer.getByRole('button', { name: 'Save' }).click()
     await expect(drawer).toBeHidden()
     await expect(amok.locator('img')).toHaveCount(0)

     await page.getByRole('button', { name: 'Import from Excel' }).click()
     const dialog = page.getByRole('dialog', { name: 'Import dishes from Excel' })
     await dialog.getByLabel('Choose file').setInputFiles({
          name: 'menu.zip',
          mimeType: 'application/zip',
          buffer: zip,
     })
     await expect(dialog).toContainText('1 dish already on your menu gets its photo')
     await dialog.getByRole('button', { name: 'Add 1 photo' }).click()
     await expect(dialog).toBeHidden({ timeout: 30_000 })
     await expect(page.getByText('1 photo added')).toBeVisible()
     await expect(amok.locator('img')).toHaveAttribute('src', /fish-amok/)
})
