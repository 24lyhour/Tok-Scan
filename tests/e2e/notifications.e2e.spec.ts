/**
 * Settings → Notifications (Telegram alerts, decided 2026-12-14): the owner saves the restaurant's
 * Telegram group (chat ID, topic); a wrong chat ID is refused; saved = locked until "Unlock to
 * change". The alerts' switches (payments, refunds, daily summary) are never locked: each saves at
 * once. Runs against a server with or without a bot (TELEGRAM_BOT_TOKEN): without one the page
 * says alerts aren't on yet and "Send a test message" is off. No message is sent here.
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
          data: {
               telegram: {
                    chatId: null,
                    topicId: null,
                    payments: true,
                    refunds: true,
                    daily: true,
                    shifts: true,
                    refundsChatId: null,
                    refundsTopicId: null,
                    shiftsChatId: null,
                    shiftsTopicId: null,
               },
          },
          depth: 0,
          overrideAccess: true,
     })
})

test('the owner saves the Telegram group (then locked) and flips the alerts at once; a wrong chat ID is refused', async ({
     page,
}) => {
     const payload = await getPayload({ config })
     // Starts with no group saved
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: {
               telegram: {
                    chatId: null,
                    topicId: null,
                    payments: true,
                    refunds: true,
                    daily: true,
               },
          },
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
     // "Send test" under each alert (its own group, else the main one); off without a bot
     const alertTests = page.getByTestId('alert-test')
     await expect(alertTests).toHaveCount(4)
     if (!hasBot) for (const button of await alertTests.all()) await expect(button).toBeDisabled()

     const chat = page.getByLabel('Group chat ID')
     const topic = page.getByLabel('Topic ID (optional)')
     const payments = page.getByRole('switch', { name: 'Guest payments' })
     const refunds = page.getByRole('switch', { name: 'Refunds' })
     const daily = page.getByRole('switch', { name: 'Daily sales summary' })
     const shifts = page.getByRole('switch', { name: 'Staff clock in & out' })
     const summaryNow = page.getByRole('button', { name: 'Send today’s summary now' })
     const state = page.getByRole('status').filter({ hasText: /Not set up yet|Locked|Unlocked/ })
     await expect(state).toHaveText('Not set up yet')
     await expect(payments).toBeChecked()
     await expect(refunds).toBeChecked()
     await expect(daily).toBeChecked()
     await expect(shifts).toBeChecked()
     // Nothing saved yet: no summary to send
     await expect(summaryNow).toHaveCount(0)

     // A name instead of the number: refused
     await chat.fill('my group')
     await page.getByRole('button', { name: 'Save and lock' }).click()
     await expect(page.getByText('Enter the group’s chat ID, e.g. -1001234567890')).toBeVisible()

     await chat.fill('-1001234567890')
     await topic.fill('7')
     await page.getByRole('button', { name: 'Save and lock' }).click()
     await expect(page.getByText('Changes saved')).toBeVisible()

     // Saved = the group locked: read-only until "Unlock to change"
     await expect(state).toHaveText('Locked')
     await expect(chat).toBeDisabled()
     await expect(topic).toBeDisabled()

     // The alerts are never locked: each switch saves the moment it is flipped
     const telegram = async () =>
          (
               await payload.findByID({
                    collection: 'organizations',
                    id: organizationId,
                    depth: 0,
                    overrideAccess: true,
               })
          ).telegram
     await expect(payments).toBeEnabled()
     await payments.click()
     await expect(payments).not.toBeChecked()
     await expect.poll(async () => (await telegram())?.payments).toBe(false)
     await daily.click()
     await expect.poll(async () => (await telegram())?.daily).toBe(false)

     await page.reload()
     await expect(chat).toHaveValue('-1001234567890')
     await expect(topic).toHaveValue('7')
     await expect(chat).toBeDisabled()
     await expect(payments).not.toBeChecked()
     await expect(refunds).toBeChecked()
     await expect(daily).not.toBeChecked()
     expect(await telegram()).toMatchObject({
          chatId: '-1001234567890',
          topicId: 7,
          payments: false,
          refunds: true,
          daily: false,
     })
     // Saved: the summary can be sent now (when this server has the bot)
     await expect(summaryNow).toBeVisible()
     if (hasBot) await expect(summaryNow).toBeEnabled()

     // Unlock, type, then "Cancel and lock": the saved values come back
     await page.getByRole('button', { name: 'Unlock to change' }).click()
     await expect(state).toHaveText('Unlocked · changing')
     await chat.fill('-1009999999999')
     await page.getByRole('button', { name: 'Cancel and lock' }).click()
     await expect(state).toHaveText('Locked')
     await expect(chat).toHaveValue('-1001234567890')

     // Unlocked and typing: flipping a switch keeps what is typed; saving locks again and leaves
     // the switches as they are
     await page.getByRole('button', { name: 'Unlock to change' }).click()
     await topic.fill('8')
     // Each alert to its own group (decided 2026-12-15): refunds to the owner's group; shift
     // closed to a topic of the main group
     const groups = page.getByTestId('alert-groups')
     const refundsGroup = groups.locator('[data-alert="refunds"]')
     const shiftsGroup = groups.locator('[data-alert="shifts"]')
     await refundsGroup.getByLabel('Send to (chat ID)').fill('owner group')
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(
          refundsGroup.getByText('Enter the group’s chat ID, e.g. -1001234567890'),
     ).toBeVisible()
     await refundsGroup.getByLabel('Send to (chat ID)').fill('-1009998887776')
     await shiftsGroup.getByLabel('Topic (optional)').fill('12')
     await refunds.click()
     await expect.poll(async () => (await telegram())?.refunds).toBe(false)
     await expect(state).toHaveText('Unlocked · changing')
     await expect(topic).toHaveValue('8')
     await page.getByRole('button', { name: 'Save changes' }).click()
     await expect(page.getByText('Changes saved')).toBeVisible()
     await expect(state).toHaveText('Locked')
     await expect(topic).toHaveValue('8')
     await expect(refundsGroup.getByLabel('Send to (chat ID)')).toHaveValue('-1009998887776')
     await expect(refundsGroup.getByLabel('Send to (chat ID)')).toBeDisabled()
     expect(await telegram()).toMatchObject({
          refundsChatId: '-1009998887776',
          refundsTopicId: null,
          paymentsChatId: null,
          shiftsChatId: null,
          shiftsTopicId: 12,
          topicId: 8,
          payments: false,
          refunds: false,
          daily: false,
     })
})
