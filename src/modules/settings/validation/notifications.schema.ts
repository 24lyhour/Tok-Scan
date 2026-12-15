/**
 * Settings → Notifications: the restaurant's Telegram group (chat ID, optional topic) and which
 * alerts it gets. Zod schema shared by the form and the server action; the organizations
 * collection checks the chat ID with the same rule.
 */
import { z } from 'zod'

import { isTelegramChatId, TELEGRAM_LIMITS } from '@/shared/lib/telegram'

export const NOTIFICATION_FIELDS = ['chatId', 'topicId', 'payments', 'refunds'] as const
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

/** A switch: on unless it posted "off" (missing = on, as the collection's default) */
const onOff = z
     .string()
     .optional()
     .transform((v) => v !== 'off')

export const notificationsSchema = z.object({
     chatId,
     topicId,
     // The switches post "on" / "off"
     payments: onOff,
     refunds: onOff,
})

/** "Send a test message": the chat typed in the form, saved or not */
export const telegramTestSchema = z.object({
     chatId: chatId.refine((v) => v !== '', 'telegramChatId'),
     topicId,
})
