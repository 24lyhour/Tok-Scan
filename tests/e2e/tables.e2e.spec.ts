/**
 * Tables page (/tables, Module 10, guide p.15). Floor plan: drag a table and it stays there after a
 * reload; the table's drawer saves seats, shape and menu. QR codes tab: each QR code's menu, one at
 * a time or many at once (a whole zone).
 */
import config from '@payload-config'
import { expect, type Page, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
     await resetTestOwner()
     const orgId = await createTestRestaurant()
     // Two menus, and a second table on the terrace (another zone)
     const payload = await getPayload({ config: await config })
     const allDay = { type: 'allDay' as const, days: [], opens: '', closes: '' }
     for (const name of ['Lunch', 'Dinner']) {
          await payload.create({
               collection: 'menus',
               data: { name: { en: name }, schedule: allDay, tenant: orgId },
               overrideAccess: true,
          })
     }
     const t01 = (
          await payload.find({
               collection: 'tables',
               where: { tenant: { equals: orgId } },
               depth: 0,
               overrideAccess: true,
          })
     ).docs[0]!
     await payload.create({
          collection: 'tables',
          data: {
               tenant: orgId,
               outlet: Number(t01.outlet),
               number: 2,
               label: 'T02',
               zone: 'Terrace',
               qrKey: 'e2ekey02',
          },
          overrideAccess: true,
     })
})

type KonvaWindow = {
     Konva: { stages: { find: (s: string) => { position: () => { x: number; y: number } }[] }[] }
}

/** Which way table T01 faces (degrees), read from the Konva canvas */
const tableRotation = (page: Page) =>
     page.evaluate(() => {
          const { Konva } = window as unknown as {
               Konva: { stages: { find: (s: string) => { rotation: () => number }[] }[] }
          }
          return Konva.stages[0]?.find('.top')[0]?.rotation()
     })

/** Where table T01 stands on the plan, in floor units (read from the Konva canvas) */
const tablePosition = (page: Page) =>
     page.evaluate(() => {
          const { Konva } = window as unknown as KonvaWindow
          return Konva.stages[0]?.find('.table')[0]?.position()
     })

async function openTables(page: Page) {
     await page.goto('/tables')
     await page.waitForLoadState('networkidle')
     await expect(page.getByRole('application', { name: 'Floor plan of Indoor' })).toBeVisible()
     await expect.poll(() => tablePosition(page)).toBeTruthy()
}

test('drag a table: it snaps to the grid and is still there after a reload', async ({ page }) => {
     await apiLogin(page, testOwner)
     await openTables(page)
     await expect(page.getByRole('link', { name: /Indoor/ })).toBeVisible()
     // Never moved: placed automatically at the top-left
     expect(await tablePosition(page)).toEqual({ x: 40, y: 40 })

     const canvas = page.getByRole('application', { name: 'Floor plan of Indoor' })
     const box = (await canvas.boundingBox())!
     const scale = box.width / 1200
     // T01 is 100 × 100 at (40, 40): grab its middle, move it 300 right and 200 down
     const from = { x: box.x + 90 * scale, y: box.y + 90 * scale }
     await page.mouse.move(from.x, from.y)
     await page.mouse.down()
     await page.mouse.move(from.x + 150 * scale, from.y + 100 * scale, { steps: 5 })
     await page.mouse.move(from.x + 303 * scale, from.y + 197 * scale, { steps: 5 })
     const saved = page.waitForResponse((r) => r.request().method() === 'POST' && r.ok())
     await page.mouse.up()
     await saved
     expect(await tablePosition(page)).toEqual({ x: 340, y: 240 })

     await openTables(page)
     expect(await tablePosition(page)).toEqual({ x: 340, y: 240 })

     // Keyboard: the table is selected by clicking it; arrows move it one grid step (Shift: 5)
     await page.mouse.click(box.x + 390 * scale, box.y + 290 * scale)
     await expect(page.getByRole('button', { name: 'Edit T01' })).toBeVisible()
     const keySaved = page.waitForResponse((r) => r.request().method() === 'POST' && r.ok())
     await page.keyboard.press('ArrowRight')
     await page.keyboard.press('Shift+ArrowDown')
     expect(await tablePosition(page)).toEqual({ x: 360, y: 340 })
     await keySaved
     await openTables(page)
     expect(await tablePosition(page)).toEqual({ x: 360, y: 340 })

     // Turn: R, or the turn button — a quarter clockwise each time, saved
     await page.mouse.click(box.x + 410 * scale, box.y + 390 * scale)
     const turned = page.waitForResponse((r) => r.request().method() === 'POST' && r.ok())
     await page.keyboard.press('r')
     await expect.poll(() => tableRotation(page)).toBe(90)
     await page.getByRole('button', { name: 'Turn T01' }).click()
     await expect.poll(() => tableRotation(page)).toBe(180)
     await turned
     await openTables(page)
     await expect.poll(() => tableRotation(page)).toBe(180)

     // The Edit button above the selected table opens its drawer
     await page.mouse.click(box.x + 410 * scale, box.y + 390 * scale)
     await page.getByRole('button', { name: 'Edit T01' }).click()
     await expect(page.getByRole('dialog', { name: 'Table T01' })).toBeVisible()
})

test('edit a table: seats and shape are saved', async ({ page }) => {
     await apiLogin(page, testOwner)
     await openTables(page)
     const list = page.getByRole('list', { name: 'Tables in Indoor' })
     await list.getByRole('button', { name: /T01/ }).click()

     const drawer = page.getByRole('dialog', { name: 'Table T01' })
     await expect(drawer).toBeVisible()
     await drawer.getByRole('button', { name: 'More seats' }).click()
     await drawer.getByRole('radio', { name: 'Round' }).click()
     await drawer.getByRole('radio', { name: '0°', exact: true }).click()
     await drawer.getByRole('button', { name: 'Save table' }).click()
     await expect(page.getByText('Table saved')).toBeVisible()
     await expect(drawer).toBeHidden()
     await expect(list.getByRole('button', { name: /T01\s*5 seats/ })).toBeVisible()

     // Still saved after a reload; the position from the last test is kept
     await openTables(page)
     await expect(list.getByRole('button', { name: /T01\s*5 seats/ })).toBeVisible()
     expect(await tablePosition(page)).toEqual({ x: 360, y: 340 })
     await expect.poll(() => tableRotation(page)).toBe(0)

     // A bar counter facing 90°: its narrow box is fitted back on the floor
     await list.getByRole('button', { name: /T01/ }).click()
     // The preview shows the change at once, before saving
     const preview = drawer.getByRole('img', { name: 'T01 · 5 seats', exact: true })
     await expect(preview.locator('[data-seat="chair"]')).toHaveCount(5)
     await drawer.getByRole('radio', { name: 'Bar counter' }).click()
     await drawer.getByRole('radio', { name: '90°', exact: true }).click()
     await expect(preview.locator('[data-seat="stool"]')).toHaveCount(5)
     await expect(preview.locator('[data-rotation="90"]')).toHaveCount(1)
     await drawer.getByRole('button', { name: 'Save table' }).click()
     await expect(page.getByText('Table saved').first()).toBeVisible()
     await openTables(page)
     await expect.poll(() => tableRotation(page)).toBe(90)

     // Back to a round table for the next tests
     await list.getByRole('button', { name: /T01/ }).click()
     await drawer.getByRole('radio', { name: 'Round' }).click()
     await drawer.getByRole('radio', { name: '0°', exact: true }).click()
     await drawer.getByRole('button', { name: 'Save table' }).click()
     await expect(drawer).toBeHidden()
})

const card = (page: Page, label: string) => page.getByRole('listitem', { name: label, exact: true })

test('QR codes tab: each QR code shows its menu; change one, then a whole zone', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/tables?view=qr')
     await page.waitForLoadState('networkidle')
     await expect(page.getByRole('heading', { name: 'QR codes & menus' })).toBeVisible()

     // One card: T02 → Dinner, still there after a reload
     const t02Menu = card(page, 'T02').getByRole('combobox', { name: 'Menu · T02' })
     await expect(t02Menu).toHaveValue('')
     await t02Menu.selectOption({ label: 'Dinner' })
     await expect(page.getByText('Menu saved')).toBeVisible()
     await page.reload()
     await expect(t02Menu.locator('option:checked')).toHaveText('Dinner')

     // Many: select all → Lunch
     await page.getByRole('checkbox', { name: 'Select all' }).check()
     await expect(page.getByText('2 tables selected')).toBeVisible()
     await page
          .getByRole('combobox', { name: 'Menu for the selected tables' })
          .selectOption({ label: 'Lunch' })
     await page.getByRole('button', { name: 'Assign menu' }).click()
     await expect(page.getByText('2 tables updated')).toBeVisible()
     for (const label of ['T01', 'T02']) {
          await expect(
               card(page, label)
                    .getByRole('combobox', { name: `Menu · ${label}` })
                    .locator('option:checked'),
          ).toHaveText('Lunch')
     }

     // A whole zone: only the terrace's table → Auto
     await page.getByRole('button', { name: 'All in Terrace' }).click()
     await expect(page.getByText('1 table selected')).toBeVisible()
     await expect(card(page, 'T02').getByRole('checkbox')).toBeChecked()
     await expect(card(page, 'T01').getByRole('checkbox')).not.toBeChecked()
     await page
          .getByRole('combobox', { name: 'Menu for the selected tables' })
          .selectOption({ label: 'Auto' })
     await page.getByRole('button', { name: 'Assign menu' }).click()
     await expect(page.getByText('1 table updated')).toBeVisible()
     await page.reload()
     await expect(t02Menu).toHaveValue('')
     await expect(
          card(page, 'T01').getByRole('combobox', { name: 'Menu · T01' }).locator('option:checked'),
     ).toHaveText('Lunch')
})

test('the table drawer changes the menu too (same data as the QR codes tab)', async ({ page }) => {
     await apiLogin(page, testOwner)
     await openTables(page)
     await page
          .getByRole('list', { name: 'Tables in Indoor' })
          .getByRole('button', { name: /T01/ })
          .click()
     const drawer = page.getByRole('dialog', { name: 'Table T01' })
     const menu = drawer.getByRole('combobox', { name: 'Menu' })
     await expect(menu.locator('option:checked')).toHaveText('Lunch')
     await menu.selectOption({ label: 'Dinner' })
     await drawer.getByRole('button', { name: 'Save table' }).click()
     await expect(page.getByText('Table saved')).toBeVisible()

     await page.getByRole('link', { name: /^QR codes/ }).click()
     await expect(
          card(page, 'T01').getByRole('combobox', { name: 'Menu · T01' }).locator('option:checked'),
     ).toHaveText('Dinner')
})
