import 'server-only'

import type { Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import type { Organization, StaffMember } from '@/payload-types'
import { formatMoney, interpolate, localizeDigits } from '@/shared/i18n/format'
import { isLocale, type Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'
import { alertTarget, sendTelegram, telegramBot } from '@/shared/lib/telegram'

import { clockLabel } from '../components/staff-ui'
import { drawerGap, drawerOff } from '../logic/shift-drawer'
import { clockedInMessage, shiftClosedMessage } from '../logic/shift-message'
import type { ShiftReport } from '../logic/shift-sales'
import { lateMinutes, type TimeRecord } from '../logic/shift-time'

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
          staffId: number
          outletId: number
          /** Not clocked out: the server closed it */
          forgotten: boolean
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
          const stillOpen = await openDrawerExpected(payload, shift.outletId, shift.staffId)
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
                    forgotten: shift.forgotten,
                    drawerOpen: stillOpen,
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

/**
 * A staff member clocked in (by hand, or Auto clock-in opened their shift): who, where, when, and
 * late or on time — to the same group as "Shift closed", under the same switch (decided
 * 2026-12-15, the owner wanted attendance in the group). Run in the background; a Telegram that
 * fails is only logged.
 */
export async function alertClockedIn(
     payload: Payload,
     organization: Organization,
     shift: {
          member: Pick<StaffMember, 'id' | 'name' | 'role'>
          outletId: number
          outletName: string
          shiftName: string
          record: TimeRecord
     },
) {
     const telegram = organization.telegram
     const to = alertTarget(telegram, 'shifts')
     if (!to || telegram?.shifts === false || !telegramBot()) return
     try {
          const locale: Locale = isLocale(organization.menuLanguage)
               ? organization.menuLanguage
               : 'en'
          const copy = getNamespace(locale, 'settings').notifications.message.clockIn
          const roles = getNamespace(locale, 'staff').roles
          const { record } = shift
          const late = lateMinutes(record)
          // The drawer they opened as they clocked in (opened just before), if any
          const { docs } = await payload.find({
               collection: 'cash-drawers',
               where: {
                    outlet: { equals: shift.outletId },
                    status: { equals: 'open' },
                    openedStaff: { equals: shift.member.id },
               },
               sort: '-openedAt',
               limit: 1,
               depth: 0,
               overrideAccess: true,
          })
          const d = docs[0]
          const pair = (usd: number, khr: number) =>
               [usd || !khr ? money(usd) : '', khr ? formatMoney(khr, 'KHR') : '']
                    .filter(Boolean)
                    .join(' + ')
          const html = clockedInMessage(
               {
                    staff: shift.member.name,
                    role: shift.member.role ? roles[shift.member.role] : '',
                    where: [organization.name, shift.outletName, shift.shiftName]
                         .filter(Boolean)
                         .join(' · '),
                    time: clockLabel(record.clockIn, locale),
                    planned: record.planned
                         ? {
                                from: clockLabel(record.planned.from, locale),
                                to: clockLabel(record.planned.to, locale),
                           }
                         : null,
                    late: late > 0 ? localizeDigits(late, locale) : null,
                    auto: record.mode === 'auto',
                    drawer: d
                         ? {
                                total: pair(
                                     d.float + (d.handoverAdded ?? 0),
                                     (d.floatKhr ?? 0) + (d.handoverAddedKhr ?? 0),
                                ),
                                from: d.continuedFromBy
                                     ? {
                                            name: d.continuedFromBy,
                                            amount: pair(d.float, d.floatKhr ?? 0),
                                       }
                                     : null,
                                added:
                                     d.handoverAdded || d.handoverAddedKhr
                                          ? pair(d.handoverAdded ?? 0, d.handoverAddedKhr ?? 0)
                                          : null,
                           }
                         : null,
               },
               copy,
               interpolate,
          )
          const sent = await sendTelegram({ ...to, html })
          if (!sent.ok) {
               payload.logger.warn({
                    msg: 'Telegram: clock-in alert not sent',
                    organization: organization.id,
                    status: sent.status,
                    error: sent.message,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Telegram: clock-in alert failed' })
     }
}

/**
 * Their own cash drawer still open at the branch: what it should hold ("$120.00 + KHR 40,000"), or
 * null (closed, or none). billing is loaded here: it imports staff.
 */
async function openDrawerExpected(payload: Payload, outletId: number, staffId: number) {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               outlet: { equals: outletId },
               status: { equals: 'open' },
               openedStaff: { equals: staffId },
          },
          sort: '-openedAt',
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const drawer = docs[0]
     if (!drawer) return null
     const { loadDrawerActivity } = await import('@/modules/billing')
     const organizationId = relationId(drawer.tenant) ?? 0
     const { totals } = await loadDrawerActivity(payload, { organizationId, outletId }, drawer, {
          overrideAccess: true,
     })
     return [
          totals.expected || !totals.khr.expected ? money(totals.expected) : '',
          totals.khr.expected ? formatMoney(totals.khr.expected, 'KHR') : '',
     ]
          .filter(Boolean)
          .join(' + ')
}
