import { describe, expect, it } from 'vitest'

import { alertTarget } from './telegram'

describe('alertTarget (where each Telegram alert goes)', () => {
     const main = { chatId: '-1001', topicId: 7 }

     it('no own group: the main group and its topic; nothing saved: nowhere', () => {
          expect(alertTarget(main, 'payments')).toEqual({ chatId: '-1001', topicId: 7 })
          expect(alertTarget(null, 'payments')).toBeNull()
          expect(alertTarget({ chatId: ' ' }, 'daily')).toBeNull()
     })

     it("its own group, with its own topic (never the main group's)", () => {
          expect(alertTarget({ ...main, refundsChatId: '-1002' }, 'refunds')).toEqual({
               chatId: '-1002',
               topicId: null,
          })
          expect(
               alertTarget({ ...main, refundsChatId: '-1002', refundsTopicId: 4 }, 'refunds'),
          ).toEqual({ chatId: '-1002', topicId: 4 })
          // Even with no main group
          expect(alertTarget({ dailyChatId: '-1003' }, 'daily')).toEqual({
               chatId: '-1003',
               topicId: null,
          })
     })

     it('a topic alone: that topic in the main group', () => {
          expect(alertTarget({ ...main, shiftsTopicId: 12 }, 'shifts')).toEqual({
               chatId: '-1001',
               topicId: 12,
          })
     })
})
