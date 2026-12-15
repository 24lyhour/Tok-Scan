'use server'

import { revalidatePath } from 'next/cache'

import { getNamespace } from '@/i18n/messages'
import { getOrgContext, getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { isLocale } from '@/shared/i18n/locales'
import { sendTelegram, telegramText } from '@/shared/lib/telegram'
import { formValues } from '@/shared/lib/validation'

import { type SettingsFormState, validate } from '../validation/errors'
import {
     type NotificationField,
     notificationsSchema,
     telegramTestSchema,
} from '../validation/notifications.schema'

/** Save the Telegram group and its alerts. Owner / admin only. */
export async function saveNotifications(
     _prev: SettingsFormState<NotificationField>,
     formData: FormData,
): Promise<SettingsFormState<NotificationField>> {
     const { payload, user, organization, canSetUp: canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(notificationsSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { chatId, topicId, payments, refunds } = result.data
     try {
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data: { telegram: { chatId: chatId || null, topicId, payments, refunds } },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Notification settings: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.settingsNotifications)
     return { status: 'idle' }
}

export type TelegramTestResult =
     | { ok: true }
     | { ok: false; error: 'denied' | 'invalid' | 'noBot' }
     | { ok: false; error: 'telegram'; message: string }

/**
 * "Send a test message" to the chat typed in the form (saved or not), in the restaurant's
 * language — Telegram's own error comes back (wrong chat ID, bot not in the group, no such topic).
 */
export async function sendTelegramTest(input: {
     chatId: string
     topicId: string
}): Promise<TelegramTestResult> {
     const { organization, canSetUp } = await getOrgContext()
     if (!canSetUp) return { ok: false, error: 'denied' }
     const parsed = telegramTestSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalid' }
     const locale = isLocale(organization.menuLanguage) ? organization.menuLanguage : 'en'
     const copy = getNamespace(locale, 'settings').notifications.message
     const sent = await sendTelegram({
          chatId: parsed.data.chatId,
          topicId: parsed.data.topicId,
          html: `✅ <b>${telegramText(copy.testTitle)}</b>\n${telegramText(
               interpolate(copy.test, { restaurant: organization.name }),
          )}`,
     })
     if (sent.ok) return { ok: true }
     return sent.error === 'noBot'
          ? { ok: false, error: 'noBot' }
          : { ok: false, error: 'telegram', message: sent.message }
}
