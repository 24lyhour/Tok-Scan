/**
 * Settings → Notifications: the restaurant's Telegram group (chat ID, optional topic; saved with
 * the form, then locked) and which alerts it gets (switches that save at once). Zod schemas
 * shared by the form and the server actions; the organizations collection checks the chat ID with
 * the same rule.
 */
import { z } from 'zod'

import { isTelegramChatId, TELEGRAM_LIMITS } from '@/shared/lib/telegram'

export const NOTIFICATION_FIELDS = ['chatId', 'topicId'] as const
export type NotificationField = (typeof NOTIFICATION_FIELDS)[number]

const chatId = z
     .string()
     .trim()
     .max(TELEGRAM_LIMITS.chatId, 'tooLong')
     .refine((v) => v === '' || isTelegramChatId(v), 'telegramChatId')

const topicId = z
     .string()
     .trim()
     .refine(
          (v) =>
               v === '' ||
               (/^\d{1,10}$/.test(v) && Number(v) >= 1 && Number(v) <= TELEGRAM_LIMITS.topicId),
          'telegramTopicId',
     )
     .transform((v) => (v === '' ? null : Number(v)))

export const notificationsSchema = z.object({ chatId, topicId })

/** The alerts' switches: each saves the moment it is flipped, even while the group is locked */
export const ALERT_SWITCHES = ['payments', 'refunds', 'daily'] as const
export type AlertSwitch = (typeof ALERT_SWITCHES)[number]

/** One alert switch flipped: which, and on or off */
export const alertSwitchSchema = z.object({
     alert: z.enum(ALERT_SWITCHES),
     on: z.boolean(),
})

/** "Send a test message": the chat typed in the form, saved or not */
export const telegramTestSchema = z.object({
     chatId: chatId.refine((v) => v !== '', 'telegramChatId'),
     topicId,
})
