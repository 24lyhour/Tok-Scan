/**
 * Settings → Notifications: the restaurant's main Telegram group (chat ID, optional topic), each
 * alert's own group (optional, decided 2026-12-15) — saved with the form, then locked — and which
 * alerts are sent (switches that save at once). Zod schemas
 * shared by the form and the server actions; the organizations collection checks the chat ID with
 * the same rule.
 */
import { z } from 'zod'

import { isTelegramChatId, TELEGRAM_ALERTS, TELEGRAM_LIMITS } from '@/shared/lib/telegram'

/** The alerts' switches: each saves the moment it is flipped, even while the group is locked */
export const ALERT_SWITCHES = TELEGRAM_ALERTS
export type AlertSwitch = (typeof ALERT_SWITCHES)[number]

/** Each alert's own group: its chat ID and topic boxes (empty = the main group) */
export const ROUTE_FIELDS = ALERT_SWITCHES.flatMap(
     (alert) => [`${alert}ChatId`, `${alert}TopicId`] as const,
)

export const NOTIFICATION_FIELDS = ['chatId', 'topicId', ...ROUTE_FIELDS] as const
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

/** An alert's own group: optional (left out or empty = the main group) */
const ownChat = chatId.default('')
const ownTopic = topicId.default(null)

export const notificationsSchema = z.object({
     chatId,
     topicId,
     paymentsChatId: ownChat,
     paymentsTopicId: ownTopic,
     refundsChatId: ownChat,
     refundsTopicId: ownTopic,
     dailyChatId: ownChat,
     dailyTopicId: ownTopic,
     shiftsChatId: ownChat,
     shiftsTopicId: ownTopic,
})
export type NotificationsInput = z.input<typeof notificationsSchema>

/** One alert switch flipped: which, and on or off */
export const alertSwitchSchema = z.object({
     alert: z.enum(ALERT_SWITCHES),
     on: z.boolean(),
})

/** "Send test" under one alert: the groups typed in the form, and which alert */
export const alertTestSchema = z.object({
     alert: z.enum(ALERT_SWITCHES),
     routes: notificationsSchema,
})

/** "Send a test message": the groups typed in the form, saved or not (a main group needed) */
export const telegramTestSchema = notificationsSchema.extend({
     chatId: chatId.refine((v) => v !== '', 'telegramChatId'),
})
