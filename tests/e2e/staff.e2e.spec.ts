/**
 * Staff (Module 12, guide p.17). The owner adds a staff member with a 4-digit PIN, puts this
 * browser in staff mode; the staff member signs in with the PIN, clocks in, takes a break, clocks
 * out (the end-of-shift report is saved), can't open owner pages; the owner exits staff mode with
 * their password and sees the shift in Sales Reports → By staff.
 */
import { expect, type Page, test } from '@playwright/test'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
     await resetTestOwner()
     await createTestRestaurant()
})

const typePin = async (page: Page, pin: string) => {
     for (const digit of pin) await page.getByRole('button', { name: digit, exact: true }).click()
}

const addStaff = async (page: Page, name: string, pin: string) => {
     await page.getByRole('button', { name: 'Add staff' }).click()
     const drawer = page.getByRole('dialog', { name: 'Add staff' })
     await drawer.getByLabel('Name').fill(name)
     await drawer.getByRole('radio', { name: 'Waiter' }).click()
     await drawer.getByLabel('4-digit PIN').fill(pin)
     await drawer.getByRole('button', { name: 'Save' }).click()
     return drawer
}

test('the owner adds staff; a PIN is unique in the branch', async ({ page }) => {
     await apiLogin(page, testOwner)
     await page.goto('/staff')
     await expect(page.getByRole('heading', { name: 'Roles & permissions' })).toBeVisible()

     await expect(await addStaff(page, 'Dara', '4321')).toBeHidden()
     const row = page.getByRole('row', { name: /Dara/ })
     await expect(row).toContainText('Waiter')
     await expect(row).toContainText('Off shift')

     const drawer = await addStaff(page, 'Sok', '4321')
     await expect(drawer.getByText('Someone in this branch already has this PIN')).toBeVisible()
})

test('a staff member signs in with their PIN, clocks in, takes a break and clocks out', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/staff')
     await page.getByRole('button', { name: 'Use this device for staff sign-in' }).click()
     await page
          .getByRole('alertdialog')
          .getByRole('button', { name: 'Use this device for staff sign-in' })
          .click()
     await expect(page).toHaveURL(/\/staff-sign-in/)
     await expect(page.getByRole('heading', { name: 'Staff sign-in' })).toBeVisible()

     await typePin(page, '9999')
     await expect(page.getByText('Wrong PIN. Try again.')).toBeVisible()
     await typePin(page, '4321')
     await expect(page).toHaveURL(/\/my-shift/)
     await expect(page.getByRole('heading', { name: 'Hello, Dara' })).toBeVisible()
     await expect(page.getByText('You are off shift.')).toBeVisible()
     // A waiter takes no payments: no "Send today's sales to Telegram"
     await expect(page.getByTestId('send-summary')).toHaveCount(0)

     await page.getByRole('button', { name: 'Clock in' }).click()
     await expect(page.getByText(/^On shift since/)).toBeVisible()
     await expect(page.getByRole('heading', { name: 'My sales this shift' })).toBeVisible()

     await page.getByRole('button', { name: 'Start break' }).click()
     await expect(page.getByText(/^On break since/)).toBeVisible()
     await page.getByRole('button', { name: 'End break' }).click()
     await expect(page.getByText(/^On shift since/)).toBeVisible()

     await page.getByRole('button', { name: 'Clock out' }).click()
     await page.getByRole('alertdialog').getByRole('button', { name: 'Clock out' }).click()
     await expect(page.getByText('You are off shift.')).toBeVisible()
     // The report (redesigned 2026-12-15): who and where, key numbers, then its sections
     const report = page.getByTestId('shift-report').first()
     await expect(report.getByRole('heading', { name: 'Dara' })).toBeVisible()
     await expect(report.getByText('End-of-shift report').first()).toBeVisible()
     await expect(report.getByText('Waiter', { exact: true }).first()).toBeVisible()
     await expect(report.getByText('Closed by the staff member').first()).toBeVisible()
     await expect(report.locator('[data-tile="net"]')).toContainText('$0.00')
     await expect(report.locator('[data-tile="orders"]')).toContainText('0')
     await expect(report.locator('[data-section="time"]')).toContainText('Breaks')
     await expect(report.locator('[data-section="sales"]')).toContainText('Gross sales')
     // No drawer closed, no money taken, nothing sold: those sections are left out
     await expect(report.locator('[data-section="drawer"]')).toHaveCount(0)
     await expect(report.getByTestId('cash-off')).toHaveCount(0)
     await expect(report.getByRole('button', { name: 'Print slip' })).toBeVisible()

     // Owner pages are not for a staff device
     await expect(page.getByRole('link', { name: 'Settings' })).toHaveCount(0)
     await page.goto('/settings/profile')
     await expect(page).toHaveURL(/\/my-shift/)
     await page.goto('/staff')
     await expect(page).toHaveURL(/\/my-shift/)

     // Switch staff → the PIN pad; Exit staff mode with the owner's password → Staff
     await page.getByRole('button', { name: 'Switch staff' }).click()
     await expect(page).toHaveURL(/\/staff-sign-in/)
     await page.getByRole('button', { name: 'Exit staff mode' }).click()
     await page.getByLabel('Owner’s password').fill('wrong-password')
     await page.getByRole('dialog').getByRole('button', { name: 'Exit staff mode' }).click()
     await expect(page.getByText('Wrong password.')).toBeVisible()
     await page.getByLabel('Owner’s password').fill(testOwner.password)
     await page.getByRole('dialog').getByRole('button', { name: 'Exit staff mode' }).click()
     await expect(page).toHaveURL(/\/staff$/)

     // The shift is in Sales Reports → By staff
     await page.goto('/reports/staff')
     const shifts = page.getByRole('table', { name: 'Staff shifts' })
     await expect(shifts.getByRole('row', { name: /Dara/ })).toContainText('Waiter')
     // View report: the same report, for the owner
     await shifts
          .getByRole('row', { name: /Dara/ })
          .getByRole('button', { name: 'View report' })
          .click()
     const dialog = page.getByRole('dialog')
     await expect(dialog.getByTestId('shift-report')).toBeVisible()
     await expect(dialog.locator('[data-section="sales"]')).toContainText('Net sales')
})
