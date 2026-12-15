import { describe, expect, it } from 'vitest'

import { alertSwitchSchema, notificationsSchema, telegramTestSchema } from './notifications.schema'

describe('notifications schema (Telegram)', () => {
     it('a group chat ID and a topic', () => {
          expect(
               notificationsSchema.parse({ chatId: ' -1001234567890 ', topicId: '7' }),
          ).toMatchObject({
               chatId: '-1001234567890',
               topicId: 7,
               // No own group for an alert: the main one
               refundsChatId: '',
               refundsTopicId: null,
          })
          expect(notificationsSchema.parse({ chatId: '@kiri_alerts', topicId: '' })).toMatchObject({
               chatId: '@kiri_alerts',
               topicId: null,
          })
     })

     it('an alert switch: payments, refunds or daily, on or off', () => {
          expect(alertSwitchSchema.parse({ alert: 'daily', on: false })).toEqual({
               alert: 'daily',
               on: false,
          })
          expect(alertSwitchSchema.safeParse({ alert: 'chatId', on: true }).success).toBe(false)
          expect(alertSwitchSchema.safeParse({ alert: 'refunds', on: 'on' }).success).toBe(false)
     })

     it('empty chat: no alerts (allowed); a wrong one or topic is refused with its code', () => {
          expect(notificationsSchema.parse({ chatId: '', topicId: '' }).chatId).toBe('')
          const bad = notificationsSchema.safeParse({ chatId: 'my group', topicId: 'abc' })
          expect(bad.success).toBe(false)
          const codes = bad.error!.issues.map((i) => i.message)
          expect(codes).toEqual(['telegramChatId', 'telegramTopicId'])
          expect(notificationsSchema.safeParse({ chatId: '123', topicId: '0' }).success).toBe(false)
     })

     it('the test needs a chat', () => {
          expect(telegramTestSchema.safeParse({ chatId: '', topicId: '' }).success).toBe(false)
          expect(telegramTestSchema.parse({ chatId: '-100123456', topicId: '' })).toMatchObject({
               chatId: '-100123456',
               topicId: null,
          })
     })

     it('each alert can have its own group and topic; a wrong one is refused on its own box', () => {
          const parsed = notificationsSchema.parse({
               chatId: '-1001234567890',
               topicId: '',
               refundsChatId: ' -1009998887776 ',
               refundsTopicId: '3',
               dailyTopicId: '9',
          })
          expect(parsed).toMatchObject({
               refundsChatId: '-1009998887776',
               refundsTopicId: 3,
               dailyChatId: '',
               dailyTopicId: 9,
          })
          const bad = notificationsSchema.safeParse({
               chatId: '-1001234567890',
               topicId: '',
               shiftsChatId: 'owner group',
          })
          expect(bad.error!.issues.map((i) => [i.path[0], i.message])).toEqual([
               ['shiftsChatId', 'telegramChatId'],
          ])
     })
})
