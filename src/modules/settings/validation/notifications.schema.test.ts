import { describe, expect, it } from 'vitest'

import { alertSwitchSchema, notificationsSchema, telegramTestSchema } from './notifications.schema'

describe('notifications schema (Telegram)', () => {
     it('a group chat ID and a topic', () => {
          expect(notificationsSchema.parse({ chatId: ' -1001234567890 ', topicId: '7' })).toEqual({
               chatId: '-1001234567890',
               topicId: 7,
          })
          expect(notificationsSchema.parse({ chatId: '@kiri_alerts', topicId: '' })).toEqual({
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
          expect(telegramTestSchema.parse({ chatId: '-100123456', topicId: '' })).toEqual({
               chatId: '-100123456',
               topicId: null,
          })
     })
})
