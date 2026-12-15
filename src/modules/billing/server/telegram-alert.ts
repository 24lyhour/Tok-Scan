import 'server-only'

import type { Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import { getPublicOrigin } from '@/modules/tenancy'
import type { Invoice, Organization, Outlet, Refund } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDateTime, formatMoney, interpolate } from '@/shared/i18n/format'
import { isLocale, type Locale } from '@/shared/i18n/locales'
import { alertTarget, sendTelegram, type TelegramAlert, telegramBot } from '@/shared/lib/telegram'

import { cashPair } from '../drawer/components/drawer-ui'
import { paidBillMessage, refundMessage } from '../logic/telegram-message'
import { type ReceiptData, receiptForAlert } from '../receipt/data'

const money = (n: number) => formatMoney(n, 'USD', { cents: true })

/** The restaurant's language: its menu's (the alert goes to its own people) */
const localeOf = (organization: Organization): Locale =>
     isLocale(organization.menuLanguage) ? organization.menuLanguage : 'en'

/** "Table T03", or with no table "Dine-in · Dara" / "Takeaway" */
function whereOf(receipt: ReceiptData, locale: Locale) {
     const copy = getNamespace(locale, 'settings').notifications.message
     const labels = getNamespace(locale, 'billing').receipt
     if (receipt.tableLabel) return interpolate(copy.table, { label: receipt.tableLabel })
     return [receipt.eatIn ? labels.dining : labels.takeaway, receipt.guestTag]
          .filter(Boolean)
          .join(' · ')
}

/** Sends, and logs (never throws) when Telegram refused it */
async function post(
     payload: Payload,
     organization: Organization,
     html: string,
     alert: TelegramAlert,
): Promise<void> {
     // The alert's own group, else the main one
     const to = alertTarget(organization.telegram, alert)
     if (!to) return
     const sent = await sendTelegram({ ...to, html })
     if (!sent.ok) {
          payload.logger.warn({
               msg: `Telegram: ${alert} alert not sent`,
               organization: organization.id,
               status: sent.status,
               error: sent.message,
          })
     }
}

/**
 * The printed receipt's page, for the alert's "View receipt" link (staff open it signed in) —
 * none when the address isn't known or is this computer's own (Telegram refuses localhost links).
 */
async function receiptLink(number: string): Promise<string | null> {
     try {
          const origin = await getPublicOrigin()
          const host = new URL(origin).hostname
          if (host === 'localhost' || host.startsWith('127.') || host === '[::1]') return null
          return new URL(APP_ROUTES.receipt(number), origin).toString()
     } catch {
          // No request around it (a script, a test): no link
          return null
     }
}

/**
 * A bill was paid (counter or ABA online): its receipt is sent to the restaurant's Telegram group
 * when it has one and the alert is on (Settings → Notifications) — the dishes, the totals, each
 * payment (cash: handed over and change), who took it, and a link to the printed receipt. Run in
 * the background after the payment is saved — never holds it up; a Telegram that fails is only
 * logged.
 */
export async function alertBillPaid(
     payload: Payload,
     organization: Organization,
     outlet: Outlet,
     invoice: Invoice,
) {
     const telegram = organization.telegram
     if (!alertTarget(telegram, 'payments') || telegram?.payments === false || !telegramBot())
          return
     try {
          const locale = localeOf(organization)
          const copy = getNamespace(locale, 'settings').notifications.message
          const billing = getNamespace(locale, 'billing')
          const g = billing.guest
          const [receipt, link] = await Promise.all([
               receiptForAlert(payload, invoice, organization.id, outlet.id, locale),
               receiptLink(invoice.number),
          ])
          const where = whereOf(receipt, locale)
          const sums = [
               { label: g.subtotal, value: money(receipt.subtotal) },
               ...(receipt.discount > 0
                    ? [
                           {
                                label: receipt.discountPercent
                                     ? `${g.discount} ${receipt.discountPercent}%`
                                     : g.discount,
                                value: `−${money(receipt.discount)}`,
                           },
                      ]
                    : []),
               ...(receipt.serviceCharge > 0
                    ? [{ label: g.serviceCharge, value: money(receipt.serviceCharge) }]
                    : []),
               ...(receipt.vat > 0 ? [{ label: g.vat, value: money(receipt.vat) }] : []),
          ]
          const html = paidBillMessage(
               {
                    restaurant: organization.name,
                    outlet: outlet.name,
                    invoice: receipt.number,
                    source: receipt.sources.map((s) => copy.source[s]).join(' + '),
                    where,
                    at: formatDateTime(receipt.paidAt, locale),
                    by: receipt.by,
                    lines: receipt.lines.map((line) => ({
                         quantity: line.quantity,
                         name: line.name,
                         options: line.options,
                         amount: money(line.amount),
                    })),
                    sums,
                    total: money(receipt.total),
                    riel:
                         receipt.exchangeRate > 0
                              ? interpolate(g.riel, {
                                     amount: formatMoney(receipt.totalKhr, 'KHR'),
                                     rate: receipt.exchangeRate.toLocaleString('en-US'),
                                })
                              : null,
                    payments: receipt.payments.map((p) => ({
                         kind: p.method,
                         method: billing.methods[p.method],
                         amount: money(p.amount),
                         note:
                              p.method === 'cash' && p.received !== null
                                   ? [
                                          `${g.received} ${cashPair(p.received, p.receivedKhr)}`,
                                          ...(p.change > 0 || p.changeKhr > 0
                                               ? [`${g.change} ${cashPair(p.change, p.changeKhr)}`]
                                               : []),
                                     ].join(' · ')
                                   : null,
                    })),
                    link,
               },
               {
                    paid: copy.paid,
                    by: copy.by,
                    total: g.total,
                    more: copy.more,
                    receipt: copy.receipt,
               },
               interpolate,
          )
          await post(payload, organization, html, 'payments')
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Telegram: bill-paid alert failed' })
     }
}

/**
 * Money given back (a refund, approved by a manager): told to the restaurant's Telegram group at
 * once when the alert is on (Settings → Notifications) — how much, how, why, who did it and who
 * approved it, and how much of the bill has gone back. Run in the background after the refund is
 * saved; a Telegram that fails is only logged.
 */
export async function alertRefund(
     payload: Payload,
     organization: Organization,
     outlet: Outlet,
     refund: Refund,
     invoice: Invoice,
) {
     const telegram = organization.telegram
     if (!alertTarget(telegram, 'refunds') || telegram?.refunds === false || !telegramBot()) return
     try {
          const locale = localeOf(organization)
          const copy = getNamespace(locale, 'settings').notifications.message
          const billing = getNamespace(locale, 'billing')
          const receipt = await receiptForAlert(
               payload,
               invoice,
               organization.id,
               outlet.id,
               locale,
          )
          const html = refundMessage(
               {
                    restaurant: organization.name,
                    outlet: outlet.name,
                    invoice: invoice.number,
                    number: refund.number,
                    where: whereOf(receipt, locale),
                    at: formatDateTime(refund.at, locale),
                    method: billing.methods[refund.method],
                    amount: money(refund.amount),
                    reason: billing.desk.refundReasons[refund.reason],
                    note: refund.note ?? '',
                    by: refund.by,
                    approvedBy: refund.approvedBy ?? '',
                    refunded: money(invoice.refunded ?? 0),
                    paid: money(invoice.paid),
                    whole: invoice.status === 'refunded',
               },
               copy,
               interpolate,
          )
          await post(payload, organization, html, 'refunds')
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Telegram: refund alert failed' })
     }
}
