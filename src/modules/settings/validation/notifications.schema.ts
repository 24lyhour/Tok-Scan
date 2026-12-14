/**
 * Settings → Notifications: the restaurant's Telegram group (chat ID, optional topic) and which
 * alerts it gets. Zod schema shared by the form and the server action; the organizations
 * collection checks the chat ID with the same rule.
 */
import { z } from 'zod'

import { isTelegramChatId, TELEGRAM_LIMITS } from '@/shared/lib/telegram'

export const NOTIFICATION_FIELDS = ['chatId', 'topicId', 'payments'] as const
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

export const notificationsSchema = z.object({
     chatId,
     topicId,
     // The switch posts "on" / "off"
     payments: z
          .string()
          .optional()
          .transform((v) => v !== 'off'),
})

/** "Send a test message": the chat typed in the form, saved or not */
export const telegramTestSchema = z.object({
     chatId: chatId.refine((v) => v !== '', 'telegramChatId'),
     topicId,
})
