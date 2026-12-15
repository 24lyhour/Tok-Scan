import { describe, expect, it } from 'vitest'

import { notificationsSchema, telegramTestSchema } from './notifications.schema'

describe('notifications schema (Telegram)', () => {
     it('a group chat ID, a topic, the payments and refunds switches', () => {
          expect(
               notificationsSchema.parse({
                    chatId: ' -1001234567890 ',
                    topicId: '7',
                    payments: 'on',
                    refunds: 'on',
               }),
          ).toEqual({ chatId: '-1001234567890', topicId: 7, payments: true, refunds: true })
          expect(
               notificationsSchema.parse({
                    chatId: '@kiri_alerts',
                    topicId: '',
                    payments: 'off',
                    refunds: 'off',
               }),
          ).toEqual({
               chatId: '@kiri_alerts',
               topicId: null,
               payments: false,
               refunds: false,
          })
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
