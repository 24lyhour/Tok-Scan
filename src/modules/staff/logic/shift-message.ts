/**
 * The Telegram alert when a staff shift closes (Settings → Notifications, decided 2026-12-15):
 * pure, so it is unit-tested; texts come from the restaurant's language.
 *
 *   👤 Shift closed — Dara (Cashier)
 *   Kiri · Main · Morning · 06:02–14:05
 *   Net sales $520.00 · Orders 18
 *   Net taken $567.00 · Cash $260.00
 *   Discounts (3) −$20.00 · Cancelled 1
 *   ⚠️ Cash short −$2.00
 *   Counted $303.00 · expected $305.00
 *
 * Someone who took no money and closed no drawer (a waiter): "No cash drawer · no money taken".
 */
import { telegramText } from '@/shared/lib/telegram'

export type ShiftClosedAlert = {
     staff: string
     /** "Cashier", '' when not known */
     role: string
     /** "Kiri · Main · Morning · 06:02–14:05" */
     where: string
     net: string
     orders: string
     /** null: they took no money */
     taken: { net: string; cash: string | null } | null
     /** null: no discounted orders */
     discounts: { count: string; amount: string } | null
     /** Cancelled orders, null: none */
     cancelled: string | null
     /** The drawer they closed; null: none */
     drawer: {
          /** short (−), over (+), or null when it was right */
          off: 'short' | 'over' | null
          difference: string
          counted: string
          expected: string
     } | null
}

export type ShiftClosedCopy = {
     title: string
     net: string
     orders: string
     taken: string
     cash: string
     discounts: string
     cancelled: string
     short: string
     over: string
     balanced: string
     counted: string
     nothing: string
}

type Fill = (text: string, values: Record<string, string>) => string

export function shiftClosedMessage(alert: ShiftClosedAlert, copy: ShiftClosedCopy, fill: Fill) {
     const t = (text: string, values: Record<string, string> = {}) =>
          telegramText(fill(text, values))
     const who = alert.role ? `${alert.staff} (${alert.role})` : alert.staff
     const lines = [
          `👤 <b>${t(copy.title, { name: who })}</b>`,
          telegramText(alert.where),
          [t(copy.net, { amount: alert.net }), t(copy.orders, { count: alert.orders })].join(' · '),
     ]
     if (alert.taken) {
          lines.push(
               [
                    t(copy.taken, { amount: alert.taken.net }),
                    ...(alert.taken.cash ? [t(copy.cash, { amount: alert.taken.cash })] : []),
               ].join(' · '),
          )
     }
     const extras = [
          ...(alert.discounts
               ? [
                      t(copy.discounts, {
                           count: alert.discounts.count,
                           amount: alert.discounts.amount,
                      }),
                 ]
               : []),
          ...(alert.cancelled ? [t(copy.cancelled, { count: alert.cancelled })] : []),
     ]
     if (extras.length) lines.push(extras.join(' · '))
     const d = alert.drawer
     if (d) {
          const counted = t(copy.counted, { counted: d.counted, expected: d.expected })
          if (d.off) {
               const text = t(d.off === 'short' ? copy.short : copy.over, {
                    amount: d.difference,
               })
               lines.push(`⚠️ <b>${text}</b>`, counted)
          } else {
               lines.push(`✅ ${t(copy.balanced)} · ${counted}`)
          }
     }
     if (!alert.taken && !d) lines.push(t(copy.nothing))
     return lines.join('\n')
}
