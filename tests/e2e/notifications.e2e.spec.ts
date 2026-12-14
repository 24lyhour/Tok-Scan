/**
 * Settings → Notifications (Telegram alerts, decided 2026-12-14): the owner saves the restaurant's
 * Telegram group (chat ID, topic) and the guest payments alert; a wrong chat ID is refused. Runs
 * against a server without a bot (no TELEGRAM_BOT_TOKEN): the page says alerts aren't on yet and
 * "Send a test message" is off. The message itself is checked by the integration tests.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

let organizationId: number

test.beforeAll(async () => {
     await resetTestOwner()
     organizationId = await createTestRestaurant()
})

test.afterAll(async () => {
     const payload = await getPayload({ config })
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: { telegram: { chatId: null, topicId: null, payments: true } },
          depth: 0,
          overrideAccess: true,
     })
})

test('the owner saves the Telegram group and the payments alert; a wrong chat ID is refused', async ({
     page,
}) => {
     await apiLogin(page, testOwner)
     await page.goto('/settings/notifications')
     await expect(page.getByRole('heading', { name: 'Notifications', level: 2 })).toBeVisible()
     // No bot on this server: said so, nothing can be sent
     await expect(page.getByTestId('telegram-not-ready')).toContainText(
          'Telegram alerts aren’t switched on for tok-scan yet',
     )
     await expect(page.getByRole('button', { name: 'Send a test message' })).toBeDisabled()

     const chat = page.getByLabel('Group chat ID')
     const topic = page.getByLabel('Topic ID (optional)')
     const payments = page.getByRole('switch', { name: 'Guest payments' })
     await expect(payments).toBeChecked()

     // A name instead of the number: refused
     await chat.fill('my group')
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(page.getByText('Enter the group’s chat ID, e.g. -1001234567890')).toBeVisible()

     await chat.fill('-1001234567890')
     await topic.fill('7')
     await payments.click()
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(page.getByText('Changes saved')).toBeVisible()

     await page.reload()
     await expect(chat).toHaveValue('-1001234567890')
     await expect(topic).toHaveValue('7')
     await expect(payments).not.toBeChecked()
     const payload = await getPayload({ config })
     const org = await payload.findByID({
          collection: 'organizations',
          id: organizationId,
          depth: 0,
          overrideAccess: true,
     })
     expect(org.telegram).toMatchObject({ chatId: '-1001234567890', topicId: 7, payments: false })
})
