'use server'

import { revalidatePath } from 'next/cache'

import { getNamespace } from '@/i18n/messages'
import { sendSummaryNow } from '@/modules/reports'
import { getWritableOrgContext } from '@/modules/tenancy'
import type { Organization } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { isLocale } from '@/shared/i18n/locales'
import { alertTarget, sendTelegram, type TelegramRoutes, telegramText } from '@/shared/lib/telegram'
import { formValues } from '@/shared/lib/validation'

import { type SettingsFormState, validate } from '../validation/errors'
import {
     ALERT_SWITCHES,
     alertSwitchSchema,
     alertTestSchema,
     type AlertSwitch,
     type NotificationField,
     type NotificationsInput,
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
     shifts: t?.shifts !== false,
     paymentsChatId: t?.paymentsChatId ?? null,
     paymentsTopicId: t?.paymentsTopicId ?? null,
     refundsChatId: t?.refundsChatId ?? null,
     refundsTopicId: t?.refundsTopicId ?? null,
     dailyChatId: t?.dailyChatId ?? null,
     dailyTopicId: t?.dailyTopicId ?? null,
     shiftsChatId: t?.shiftsChatId ?? null,
     shiftsTopicId: t?.shiftsTopicId ?? null,
})

/**
 * Save where alerts go: the main group (chat ID, topic) and each alert's own group (empty = the
 * main one) — the alerts' switches save on their own. Owner / admin only.
 */
export async function saveNotifications(
     _prev: SettingsFormState<NotificationField>,
     formData: FormData,
): Promise<SettingsFormState<NotificationField>> {
     const { payload, user, organization, canSetUp: canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(notificationsSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const routes = result.data
     try {
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data: {
                    telegram: {
                         ...telegramOf(organization.telegram),
                         ...routes,
                         chatId: routes.chatId || null,
                         paymentsChatId: routes.paymentsChatId || null,
                         refundsChatId: routes.refundsChatId || null,
                         dailyChatId: routes.dailyChatId || null,
                         shiftsChatId: routes.shiftsChatId || null,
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
 * One alert switch flipped (guest payments, refunds, daily summary, shift closed): saved at once, even while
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
     | { ok: true; groups: number }
     | { ok: false; error: 'denied' | 'invalid' | 'noBot' }
     | { ok: false; error: 'telegram'; message: string; alerts: string }

/**
 * "Send a test message" to every group typed in the form (saved or not): the main one and each
 * alert's own — one message per group (and topic), saying which alerts it will get, in the
 * restaurant's language. Telegram's own error comes back (wrong chat ID, bot not in the group, no
 * such topic) with the alerts of that group.
 */
export async function sendTelegramTest(input: NotificationsInput): Promise<TelegramTestResult> {
     const { organization, canSetUp } = await getWritableOrgContext()
     if (!canSetUp) return { ok: false, error: 'denied' }
     const parsed = telegramTestSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalid' }
     const locale = isLocale(organization.menuLanguage) ? organization.menuLanguage : 'en'
     const settings = getNamespace(locale, 'settings').notifications
     const copy = settings.message
     const routes = parsed.data satisfies TelegramRoutes
     // Each group (and topic) once, with the alerts it gets
     const groups = new Map<string, { chatId: string; topicId: number | null; alerts: string[] }>()
     const main = alertTarget(routes, 'payments')!
     groups.set(`${routes.chatId}|${routes.topicId ?? ''}`, {
          chatId: routes.chatId,
          topicId: routes.topicId,
          alerts: [],
     })
     for (const alert of ALERT_SWITCHES) {
          const to = alertTarget(routes, alert) ?? main
          const key = `${to.chatId}|${to.topicId ?? ''}`
          const group = groups.get(key) ?? { ...to, alerts: [] }
          group.alerts.push(settings[alert])
          groups.set(key, group)
     }
     for (const group of groups.values()) {
          const alerts = group.alerts.join(', ')
          const sent = await sendTelegram({
               chatId: group.chatId,
               topicId: group.topicId,
               html: [
                    `✅ <b>${telegramText(copy.testTitle)}</b>`,
                    telegramText(interpolate(copy.test, { restaurant: organization.name })),
                    ...(alerts ? [telegramText(interpolate(copy.testAlerts, { alerts }))] : []),
               ].join('\n'),
          })
          if (!sent.ok) {
               return sent.error === 'noBot'
                    ? { ok: false, error: 'noBot' }
                    : { ok: false, error: 'telegram', message: sent.message, alerts }
          }
     }
     return { ok: true, groups: groups.size }
}

export type AlertTestResult =
     | { ok: true }
     | { ok: false; error: 'denied' | 'invalid' | 'noBot' | 'noGroup' }
     | { ok: false; error: 'telegram'; message: string }

/**
 * "Send test" under one alert: a test message to the group (and topic) that alert goes to, as
 * typed in the form (saved or not) — its own group, else the main one.
 */
export async function sendAlertTest(
     input: NotificationsInput,
     alert: AlertSwitch,
): Promise<AlertTestResult> {
     const { organization, canSetUp } = await getWritableOrgContext()
     if (!canSetUp) return { ok: false, error: 'denied' }
     const parsed = alertTestSchema.safeParse({ alert, routes: input })
     if (!parsed.success) return { ok: false, error: 'invalid' }
     const to = alertTarget(parsed.data.routes satisfies TelegramRoutes, parsed.data.alert)
     if (!to) return { ok: false, error: 'noGroup' }
     const locale = isLocale(organization.menuLanguage) ? organization.menuLanguage : 'en'
     const settings = getNamespace(locale, 'settings').notifications
     const copy = settings.message
     const sent = await sendTelegram({
          chatId: to.chatId,
          topicId: to.topicId,
          html: [
               `✅ <b>${telegramText(copy.testTitle)}</b>`,
               telegramText(interpolate(copy.test, { restaurant: organization.name })),
               telegramText(interpolate(copy.testAlerts, { alerts: settings[parsed.data.alert] })),
          ].join('\n'),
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
     const { payload, user, organization, outlet, canSetUp } = await getWritableOrgContext()
     if (!canSetUp || !outlet) return { ok: false, error: 'denied' }
     if (!alertTarget(organization.telegram, 'daily')) return { ok: false, error: 'noGroup' }
     try {
          const sentBy = user.name?.trim() || user.email
          const sent = await sendSummaryNow(payload, organization, outlet, sentBy)
          if (sent.ok) return { ok: true }
          return sent.error === 'noBot'
               ? { ok: false, error: 'noBot' }
               : { ok: false, error: 'telegram', message: sent.message }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Notification settings: summary not sent' })
          return { ok: false, error: 'telegram', message: 'error' }
     }
}
