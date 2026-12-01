/**
 * Floor plan (/tables, Module 10, guide p.15): drag a table and it stays there after a reload;
 * double-click or the table's button opens its drawer, where seats and shape are saved.
 */
import { expect, type Page, test } from '@playwright/test'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
     await resetTestOwner()
     await createTestRestaurant()
})

type KonvaWindow = {
     Konva: { stages: { find: (s: string) => { position: () => { x: number; y: number } }[] }[] }
}

/** Where table T01 stands on the plan, in floor units (read from the Konva canvas) */
const tablePosition = (page: Page) =>
     page.evaluate(() => {
          const { Konva } = window as unknown as KonvaWindow
          return Konva.stages[0]?.find('Group')[0]?.position()
     })

async function openTables(page: Page) {
     await page.goto('/tables')
     await page.waitForLoadState('networkidle')
     await expect(page.getByRole('img', { name: 'Floor plan of Indoor' })).toBeVisible()
     await expect.poll(() => tablePosition(page)).toBeTruthy()
}

test('drag a table: it snaps to the grid and is still there after a reload', async ({ page }) => {
     await apiLogin(page, testOwner)
     await openTables(page)
     await expect(page.getByRole('link', { name: /Indoor/ })).toBeVisible()
     // Never moved: placed automatically at the top-left
     expect(await tablePosition(page)).toEqual({ x: 40, y: 40 })

     const canvas = page.getByRole('img', { name: 'Floor plan of Indoor' })
     const box = (await canvas.boundingBox())!
     const scale = box.width / 1200
     // T01 is 80 × 80 at (40, 40): grab its middle, move it 300 right and 200 down
     const from = { x: box.x + 80 * scale, y: box.y + 80 * scale }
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
     await drawer.getByRole('button', { name: 'Save table' }).click()
     await expect(page.getByText('Table saved')).toBeVisible()
     await expect(drawer).toBeHidden()
     await expect(list.getByRole('button', { name: /T01\s*5 seats/ })).toBeVisible()

     // Still saved after a reload; the position from the last test is kept
     await openTables(page)
     await expect(list.getByRole('button', { name: /T01\s*5 seats/ })).toBeVisible()
     expect(await tablePosition(page)).toEqual({ x: 340, y: 240 })
})
