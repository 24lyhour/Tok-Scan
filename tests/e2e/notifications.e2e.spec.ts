/**
 * Settings → Notifications (Telegram alerts, decided 2026-12-14): the owner saves the restaurant's
 * Telegram group (chat ID, topic) and the guest payments alert; a wrong chat ID is refused. Runs
 * against a server with or without a bot (TELEGRAM_BOT_TOKEN): without one the page says alerts
 * aren't on yet and "Send a test message" is off. Saved = locked until "Unlock to change". No
 * message is sent here; the message itself is checked by the integration tests.
 */
import config from '@payload-config'
import { expect, test } from '@playwright/test'
import { getPayload } from 'payload'

import { apiLogin } from '../helpers/api-login'
import { createTestRestaurant, resetTestOwner, testOwner } from '../helpers/test-owner'

test.describe.configure({ mode: 'serial' })

/** The server has tok-scan's bot (TELEGRAM_BOT_TOKEN in .env, read by the server and this test) */
const hasBot = !!process.env.TELEGRAM_BOT_TOKEN?.trim()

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
          data: { telegram: { chatId: null, topicId: null, payments: true, refunds: true } },
          depth: 0,
          overrideAccess: true,
     })
})

test('the owner saves the Telegram group and the payments alert (then locked); a wrong chat ID is refused', async ({
     page,
}) => {
     const payload = await getPayload({ config })
     // Starts with no group saved
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: { telegram: { chatId: null, topicId: null, payments: true, refunds: true } },
          depth: 0,
          overrideAccess: true,
     })
     await apiLogin(page, testOwner)
     await page.goto('/settings/notifications')
     await expect(page.getByRole('heading', { name: 'Notifications', level: 2 })).toBeVisible()
     if (hasBot) {
          await expect(page.getByTestId('telegram-not-ready')).toHaveCount(0)
     } else {
          // No bot on this server: said so, nothing can be sent
          await expect(page.getByTestId('telegram-not-ready')).toContainText(
               'Telegram alerts aren’t switched on for tok-scan yet',
          )
          await expect(page.getByRole('button', { name: 'Send a test message' })).toBeDisabled()
     }

     const chat = page.getByLabel('Group chat ID')
     const topic = page.getByLabel('Topic ID (optional)')
     const payments = page.getByRole('switch', { name: 'Guest payments' })
     const refunds = page.getByRole('switch', { name: 'Refunds' })
     const state = page.getByRole('status').filter({ hasText: /Not set up yet|Locked|Unlocked/ })
     await expect(state).toHaveText('Not set up yet')
     await expect(payments).toBeChecked()
     await expect(refunds).toBeChecked()

     // A name instead of the number: refused
     await chat.fill('my group')
     await page.getByRole('button', { name: 'Save and lock' }).click()
     await expect(page.getByText('Enter the group’s chat ID, e.g. -1001234567890')).toBeVisible()

     await chat.fill('-1001234567890')
     await topic.fill('7')
     await payments.click()
     await page.getByRole('button', { name: 'Save and lock' }).click()
     await expect(page.getByText('Changes saved')).toBeVisible()

     // Saved = locked: read-only until "Unlock to change"
     await expect(state).toHaveText('Locked')
     await expect(chat).toBeDisabled()
     await expect(payments).toBeDisabled()
     await page.reload()
     await expect(chat).toHaveValue('-1001234567890')
     await expect(topic).toHaveValue('7')
     await expect(payments).not.toBeChecked()
     await expect(chat).toBeDisabled()
     const org = await payload.findByID({
          collection: 'organizations',
          id: organizationId,
          depth: 0,
          overrideAccess: true,
     })
     expect(org.telegram).toMatchObject({
          chatId: '-1001234567890',
          topicId: 7,
          payments: false,
          refunds: true,
     })
     await expect(refunds).toBeDisabled()

     // Unlock, type, then "Cancel and lock": the saved values come back
     await page.getByRole('button', { name: 'Unlock to change' }).click()
     await expect(state).toHaveText('Unlocked · changing')
     await chat.fill('-1009999999999')
     await page.getByRole('button', { name: 'Cancel and lock' }).click()
     await expect(state).toHaveText('Locked')
     await expect(chat).toHaveValue('-1001234567890')

     // Unlock and save a change: locked again
     await page.getByRole('button', { name: 'Unlock to change' }).click()
     await payments.click()
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(page.getByText('Changes saved')).toBeVisible()
     await expect(state).toHaveText('Locked')
     await expect(payments).toBeChecked()
})
