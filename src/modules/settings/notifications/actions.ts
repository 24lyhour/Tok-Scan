'use server'

import { revalidatePath } from 'next/cache'

import { getNamespace } from '@/i18n/messages'
import { sendSummaryNow } from '@/modules/reports'
import { getOrgContext, getWritableOrgContext } from '@/modules/tenancy'
import type { Organization } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { isLocale } from '@/shared/i18n/locales'
import { sendTelegram, telegramText } from '@/shared/lib/telegram'
import { formValues } from '@/shared/lib/validation'

import { type SettingsFormState, validate } from '../validation/errors'
import {
     alertSwitchSchema,
     type NotificationField,
     notificationsSchema,
     telegramTestSchema,
} from '../validation/notifications.schema'

/** The whole Telegram group as saved now (each save writes all of it, changing one part) */
const telegramOf = (t: Organization['telegram']) => ({
     chatId: t?.chatId ?? null,
     topicId: t?.topicId ?? null,
     payments: t?.payments !== false,
     refunds: t?.refunds !== false,
     daily: t?.daily !== false,
})

/** Save the Telegram group (chat ID, topic) — the alerts' switches save on their own. Owner / admin only. */
export async function saveNotifications(
     _prev: SettingsFormState<NotificationField>,
     formData: FormData,
): Promise<SettingsFormState<NotificationField>> {
     const { payload, user, organization, canSetUp: canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(notificationsSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { chatId, topicId } = result.data
     try {
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data: {
                    telegram: {
                         ...telegramOf(organization.telegram),
                         chatId: chatId || null,
                         topicId,
                    },
               },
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

/**
 * One alert switch flipped (guest payments, refunds, daily summary): saved at once, even while
 * the group is locked — it changes what is sent, never where. Owner / admin only.
 */
export async function saveAlertSwitch(input: unknown): Promise<{ ok: boolean }> {
     const { payload, user, organization, canSetUp: canEdit } = await getWritableOrgContext()
     const parsed = alertSwitchSchema.safeParse(input)
     if (!canEdit || !parsed.success) return { ok: false }
     const { alert, on } = parsed.data
     try {
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data: { telegram: { ...telegramOf(organization.telegram), [alert]: on } },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Notification settings: alert switch not saved' })
          return { ok: false }
     }
     revalidatePath(APP_ROUTES.settingsNotifications)
     return { ok: true }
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

export type SummaryNowResult =
     | { ok: true }
     | { ok: false; error: 'denied' | 'noGroup' | 'noBot' }
     | { ok: false; error: 'telegram'; message: string }

/**
 * "Send today's summary now": this outlet's business day so far (or whole, once its last shift
 * is over) to the SAVED group — the same message the daily summary sends after midnight.
 */
export async function sendTodaysSummary(): Promise<SummaryNowResult> {
     const { payload, organization, outlet, canSetUp } = await getOrgContext()
     if (!canSetUp || !outlet) return { ok: false, error: 'denied' }
     if (!organization.telegram?.chatId) return { ok: false, error: 'noGroup' }
     try {
          const sent = await sendSummaryNow(payload, organization, outlet)
          if (sent.ok) return { ok: true }
          return sent.error === 'noBot'
               ? { ok: false, error: 'noBot' }
               : { ok: false, error: 'telegram', message: sent.message }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Notification settings: summary not sent' })
          return { ok: false, error: 'telegram', message: 'error' }
     }
}
