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
 * Forgotten (decided 2026-12-15): "⚠️ Cash drawer still open · expected $120.00" and "⚠️ Didn't clock
 * out — closed at the end of the shift".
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
     /** They didn't clock out: the server closed it at the end of the shift (decided 2026-12-15) */
     forgotten: boolean
     /** Their cash drawer still open as it closed: what it should hold; null: closed / none */
     drawerOpen: string | null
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
     forgotten: string
     drawerOpen: string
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
     if (alert.drawerOpen)
          lines.push(`⚠️ <b>${t(copy.drawerOpen, { amount: alert.drawerOpen })}</b>`)
     else if (!alert.taken && !d) lines.push(t(copy.nothing))
     if (alert.forgotten) lines.push(`⚠️ <b>${t(copy.forgotten)}</b>`)
     return lines.join('\n')
}

/**
 * The Telegram alert when a staff member clocks in (same switch and group as "Shift closed"):
 *
 *   🟢 Clocked in — Dara (Cashier)
 *   Kiri · Main · Morning
 *   🕒 At 6:20 AM · Shift 6:00 AM–2:00 PM
 *   ⏰ Late 20 min          (or ✅ On time · 🤖 Automatic when Auto clock-in opened it)
 *   💵 Drawer $35.00 — from Vanna $25.00 + added $10.00
 */
export type ClockedInAlert = {
     staff: string
     role: string
     /** "Kiri · Main · Morning" */
     where: string
     time: string
     /** Their assigned shift that day; null: none */
     planned: { from: string; to: string } | null
     /** Minutes late (localized digits); null: not late (on time when they have a shift) */
     late: string | null
     /** Opened by Auto clock-in */
     auto: boolean
     /** The cash drawer they opened with it: what is in it, from whom, added on top; null: none */
     drawer: {
          total: string
          from: { name: string; amount: string } | null
          added: string | null
     } | null
}

export type ClockedInCopy = {
     title: string
     at: string
     onTime: string
     late: string
     auto: string
     planned: string
     drawer: string
     drawerFrom: string
     drawerAdded: string
}

export function clockedInMessage(alert: ClockedInAlert, copy: ClockedInCopy, fill: Fill) {
     const t = (text: string, values: Record<string, string> = {}) =>
          telegramText(fill(text, values))
     const who = alert.role ? `${alert.staff} (${alert.role})` : alert.staff
     const lines = [`🟢 <b>${t(copy.title, { name: who })}</b>`, telegramText(alert.where)]
     lines.push(
          [
               `🕒 ${t(copy.at, { time: alert.time })}`,
               ...(alert.planned ? [t(copy.planned, alert.planned)] : []),
          ].join(' · '),
     )
     if (alert.auto) lines.push(`🤖 ${t(copy.auto)}`)
     else if (alert.late) lines.push(`⏰ <b>${t(copy.late, { minutes: alert.late })}</b>`)
     else if (alert.planned) lines.push(`✅ ${t(copy.onTime)}`)
     const d = alert.drawer
     if (d) {
          lines.push(
               [
                    `💵 ${t(copy.drawer, { amount: d.total })}`,
                    ...(d.from ? [` — ${t(copy.drawerFrom, d.from)}`] : []),
                    ...(d.added ? [` + ${t(copy.drawerAdded, { amount: d.added })}`] : []),
               ].join(''),
          )
     }
     return lines.join('\n')
}
