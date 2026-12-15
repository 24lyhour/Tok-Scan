import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { telegramBot } from '@/shared/lib/telegram'

import { SettingsHeader } from '../components/settings-header'
import { NotificationsEditor } from './form'

export async function notificationSettingsMetadata(): Promise<Metadata> {
     const { m } = await getTranslations('settings')
     return { title: m.meta.notifications }
}

/**
 * /settings/notifications — Telegram alerts (decided 2026-12-14): the restaurant's own group
 * (chat ID, optional topic) that tok-scan's bot posts to, for every outlet, and which alerts it
 * gets (guest payments, refunds, the daily sales summary, each staff shift closed). "Send a test
 * message" checks it before saving; "Send today's summary now" shows the daily summary at once.
 */
export async function NotificationSettingsPage() {
     const { organization, canSetUp: canEdit, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     const { m } = await getTranslations('settings')
     const bot = telegramBot()
     const telegram = organization.telegram

     return (
          <TranslationsProvider namespaces={['settings']}>
               <div className="mx-auto max-w-3xl space-y-5">
                    <SettingsHeader
                         active="notifications"
                         title={m.notifications.title}
                         subtitle={m.notifications.subtitle}
                    />
                    <NotificationsEditor
                         values={{
                              chatId: telegram?.chatId ?? '',
                              topicId: telegram?.topicId ? String(telegram.topicId) : '',
                              payments: telegram?.payments !== false,
                              refunds: telegram?.refunds !== false,
                              daily: telegram?.daily !== false,
                              shifts: telegram?.shifts !== false,
                              paymentsChatId: telegram?.paymentsChatId ?? '',
                              paymentsTopicId: telegram?.paymentsTopicId
                                   ? String(telegram.paymentsTopicId)
                                   : '',
                              refundsChatId: telegram?.refundsChatId ?? '',
                              refundsTopicId: telegram?.refundsTopicId
                                   ? String(telegram.refundsTopicId)
                                   : '',
                              dailyChatId: telegram?.dailyChatId ?? '',
                              dailyTopicId: telegram?.dailyTopicId
                                   ? String(telegram.dailyTopicId)
                                   : '',
                              shiftsChatId: telegram?.shiftsChatId ?? '',
                              shiftsTopicId: telegram?.shiftsTopicId
                                   ? String(telegram.shiftsTopicId)
                                   : '',
                         }}
                         ready={bot !== null}
                         botName={bot?.username ?? null}
                         canEdit={canEdit}
                    />
               </div>
          </TranslationsProvider>
     )
}
