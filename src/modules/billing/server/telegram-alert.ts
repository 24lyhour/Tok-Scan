import 'server-only'

import type { Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import type { Invoice, Organization, Outlet } from '@/payload-types'
import { formatDateTime, formatMoney, interpolate } from '@/shared/i18n/format'
import { isLocale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'
import { sendTelegram, telegramBot } from '@/shared/lib/telegram'

import { paidBillMessage } from '../logic/telegram-message'

/**
 * A bill was paid (counter or ABA online): told to the restaurant's Telegram group when it has
 * one and the alert is on (Settings → Notifications). Run in the background after the payment is
 * saved — never holds it up; a Telegram that fails is only logged.
 */
export async function alertBillPaid(
     payload: Payload,
     organization: Organization,
     outlet: Outlet,
     invoice: Invoice,
) {
     const telegram = organization.telegram
     if (!telegram?.chatId || telegram.payments === false || !telegramBot()) return
     try {
          const tableId = relationId(invoice.table)
          const [payments, table] = await Promise.all([
               payload.find({
                    collection: 'payments',
                    where: { invoice: { equals: invoice.id } },
                    sort: 'createdAt',
                    pagination: false,
                    depth: 0,
                    overrideAccess: true,
                    select: { method: true, amount: true },
               }),
               tableId
                    ? payload
                           .findByID({
                                collection: 'tables',
                                id: tableId,
                                depth: 0,
                                overrideAccess: true,
                                select: { label: true },
                           })
                           .catch(() => null)
                    : null,
          ])
          const locale = isLocale(organization.menuLanguage) ? organization.menuLanguage : 'en'
          const copy = getNamespace(locale, 'settings').notifications.message
          const methods = getNamespace(locale, 'billing').methods
          const money = (n: number) => formatMoney(n, 'USD', { cents: true })
          const html = paidBillMessage(
               {
                    restaurant: organization.name,
                    outlet: outlet.name,
                    invoice: invoice.number,
                    total: money(invoice.total),
                    where: table?.label
                         ? interpolate(copy.table, { label: table.label })
                         : copy.counter,
                    payments: payments.docs.map((p) => ({
                         method: methods[p.method],
                         amount: money(p.amount),
                    })),
                    by: invoice.by,
                    at: formatDateTime(invoice.paidAt ?? invoice.issuedAt, locale),
               },
               copy,
               interpolate,
          )
          const sent = await sendTelegram({
               chatId: telegram.chatId,
               topicId: telegram.topicId,
               html,
          })
          if (!sent.ok) {
               payload.logger.warn({
                    msg: 'Telegram: bill-paid alert not sent',
                    organization: organization.id,
                    status: sent.status,
                    error: sent.message,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Telegram: bill-paid alert failed' })
     }
}
