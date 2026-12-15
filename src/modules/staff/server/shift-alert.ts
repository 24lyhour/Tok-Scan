import 'server-only'

import type { Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import type { Organization } from '@/payload-types'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { isLocale, type Locale } from '@/shared/i18n/locales'
import { alertTarget, sendTelegram, telegramBot } from '@/shared/lib/telegram'

import { clockLabel } from '../components/staff-ui'
import { drawerGap, drawerOff } from '../logic/shift-drawer'
import { shiftClosedMessage } from '../logic/shift-message'
import type { ShiftReport } from '../logic/shift-sales'

const money = (n: number) => formatMoney(n, 'USD', { cents: true })

/**
 * A staff shift closed (by them, the owner, or by itself when its time ran out): its report in
 * short is sent to the restaurant's Telegram group when it has one and the alert is on (Settings →
 * Notifications, decided 2026-12-15) — sales, the money taken, and the cash drawer short or over.
 * Run in the background after the shift is saved; a Telegram that fails is only logged.
 */
export async function alertShiftClosed(
     payload: Payload,
     organization: Organization,
     shift: {
          staffName: string
          shiftName: string
          clockIn: number
          clockOut: number
          report: ShiftReport
     },
) {
     const telegram = organization.telegram
     // The shift alert's own group, else the main one
     const to = alertTarget(telegram, 'shifts')
     if (!to || telegram?.shifts === false || !telegramBot()) return
     try {
          const locale: Locale = isLocale(organization.menuLanguage)
               ? organization.menuLanguage
               : 'en'
          const copy = getNamespace(locale, 'settings').notifications.message.shift
          const roles = getNamespace(locale, 'staff').roles
          const { report: r } = shift
          const count = (n: number) => localizeDigits(n, locale)
          const cash = r.money?.byMethod.find((x) => x.method === 'cash')
          const d = r.drawer
          const html = shiftClosedMessage(
               {
                    staff: shift.staffName,
                    role: r.place?.role ? roles[r.place.role] : '',
                    where: [
                         r.place?.restaurant,
                         r.place?.outlet,
                         shift.shiftName,
                         `${clockLabel(shift.clockIn, locale)}–${clockLabel(shift.clockOut, locale)}`,
                    ]
                         .filter(Boolean)
                         .join(' · '),
                    net: money(r.net),
                    orders: count(r.served),
                    taken:
                         r.money && (r.money.payments > 0 || r.money.refunds > 0)
                              ? { net: money(r.money.net), cash: cash ? money(cash.total) : null }
                              : null,
                    discounts: r.discounts
                         ? { count: count(r.discounts), amount: `−${money(r.discounted ?? 0)}` }
                         : null,
                    cancelled: r.cancelled > 0 ? count(r.cancelled) : null,
                    drawer: d
                         ? {
                                off: drawerOff(d) ? (drawerGap(d).short ? 'short' : 'over') : null,
                                difference: drawerGap(d).text,
                                counted: money(d.counted),
                                expected: money(d.expected),
                           }
                         : null,
               },
               copy,
               interpolate,
          )
          const sent = await sendTelegram({ ...to, html })
          if (!sent.ok) {
               payload.logger.warn({
                    msg: 'Telegram: shift-closed alert not sent',
                    organization: organization.id,
                    status: sent.status,
                    error: sent.message,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Telegram: shift-closed alert failed' })
     }
}
