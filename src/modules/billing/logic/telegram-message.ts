/**
 * The Telegram alert for a paid bill (Settings → Notifications, decided 2026-12-14; a receipt
 * since 2026-12-15; a clean, one-fact-a-line layout since 2026-12-15): pure, so it is
 * unit-tested; texts come from the restaurant's language.
 *
 *   🧾 $15.60 paid · KHQR + Cash
 *   Kiri · Main
 *
 *   📱 Digital menu · Table T03
 *   🔖 INV-KIRI-2612-00042
 *   🕒 14 Dec 2026, 14:32
 *
 *   ┃ 2× Fish Amok — $13.00          (a quote box; folded when long)
 *   ┃ 1× Iced Coffee — $2.00
 *   ┃     Less sugar
 *
 *   Subtotal $15.00
 *   Discount 10% −$1.50
 *   VAT $1.42
 *   Total $15.60
 *   ≈ ៛64,000 @ 4,100
 *
 *   🏦 KHQR $10.00
 *   💵 Cash $5.60
 *      ↳ Received $10.00 · Change $4.40
 *   👤 By Dara
 *   🔗 View receipt (a link)
 */
import type { PaymentMethod } from '../collections/payments/constants'
import { telegramText } from '@/shared/lib/telegram'

/** At most this many dishes are listed; the rest are counted ("+3 more") */
export const ALERT_MAX_LINES = 30

/** More dish lines than this: the box is folded (tap to open), so the totals stay in view */
export const ALERT_FOLD_LINES = 6

/** Each payment method's mark */
const METHOD_ICON: Record<PaymentMethod, string> = {
     cash: '💵',
     khqr: '🏦',
     aba: '🏦',
     card: '💳',
     other: '🔹',
}

export type PaidBillAlert = {
     restaurant: string
     outlet: string
     invoice: string
     /** Where it was ordered: "📱 Digital menu", "🖥️ POS", both ("… + …"); '' when not known */
     source: string
     /** "Table T03", "Dine-in · Dara", "Takeaway" */
     where: string
     at: string
     by: string
     lines: { quantity: number; name: string; options: string[]; amount: string }[]
     /** Subtotal, discount, service charge, VAT — labelled, only those on the bill */
     sums: { label: string; value: string }[]
     total: string
     /** "≈ ៛64,000 @ 4,100", or null */
     riel: string | null
     /** Each payment (`kind`: which method, `method`: its name); cash adds what was handed over
      *  and the change */
     payments: { kind: PaymentMethod; method: string; amount: string; note: string | null }[]
     /** The printed receipt's page, or null */
     link: string | null
}

export type PaidBillCopy = {
     paid: string
     by: string
     total: string
     more: string
     receipt: string
}

export function paidBillMessage(
     alert: PaidBillAlert,
     copy: PaidBillCopy,
     fill: (template: string, values: Record<string, string>) => string,
): string {
     const t = telegramText
     const shown = alert.lines.slice(0, ALERT_MAX_LINES)
     const hidden = alert.lines.length - shown.length
     const dishes = shown.flatMap((line) => [
          `${line.quantity}× ${t(line.name)} — ${t(line.amount)}`,
          ...(line.options.length ? [`    <i>${t(line.options.join(' · '))}</i>`] : []),
     ])
     if (hidden > 0) dishes.push(`<i>${t(fill(copy.more, { count: String(hidden) }))}</i>`)
     const methods = [...new Set(alert.payments.map((p) => p.method))].join(' + ')
     const quote = dishes.length > ALERT_FOLD_LINES ? '<blockquote expandable>' : '<blockquote>'
     const blocks = [
          [
               `🧾 <b>${t(fill(copy.paid, { amount: alert.total }))}</b>${methods ? ` · ${t(methods)}` : ''}`,
               `${t(alert.restaurant)} · ${t(alert.outlet)}`,
          ],
          [
               [alert.source, alert.where].filter(Boolean).map(t).join(' · '),
               `🔖 ${t(alert.invoice)}`,
               `🕒 ${t(alert.at)}`,
          ].filter((line) => line.trim() !== ''),
          dishes.length ? [`${quote}${dishes.join('\n')}</blockquote>`] : [],
          [
               ...alert.sums.map((sum) => `${t(sum.label)} ${t(sum.value)}`),
               `<b>${t(copy.total)} ${t(alert.total)}</b>`,
               ...(alert.riel ? [t(alert.riel)] : []),
          ],
          [
               ...alert.payments.flatMap((p) => [
                    `${METHOD_ICON[p.kind]} ${t(p.method)} ${t(p.amount)}`,
                    ...(p.note ? [`     ↳ ${t(p.note)}`] : []),
               ]),
               `👤 ${t(fill(copy.by, { name: alert.by }))}`,
               ...(alert.link
                    ? [
                           `🔗 <a href="${t(alert.link).replace(/"/g, '&quot;')}">${t(copy.receipt)}</a>`,
                      ]
                    : []),
          ],
     ]
     return blocks
          .filter((block) => block.length > 0)
          .map((block) => block.join('\n'))
          .join('\n\n')
}

/**
 * The Telegram alert for a refund (decided 2026-12-15): money given back, sent at once.
 *
 *   ↩️ $12.00 refunded · Kiri · Main
 *   Table T03 · INV-KIRI-2612-00042 · 15 Dec 2026, 15:10
 *   Cash $12.00 · RFD-7Q2K9XAB
 *   Reason: Dish returned — wrong order · cold soup
 *   By Dara · Approved by Sokha
 *   Refunded so far $12.00 of $24.50
 */
export type RefundAlert = {
     restaurant: string
     outlet: string
     invoice: string
     /** The refund's own number (RFD-…) */
     number: string
     where: string
     at: string
     method: string
     amount: string
     reason: string
     /** What the staff typed, or '' */
     note: string
     by: string
     approvedBy: string
     /** All refunded on this bill so far (this one included), and what was paid */
     refunded: string
     paid: string
     /** Everything paid has gone back */
     whole: boolean
}

export type RefundCopy = {
     refunded: string
     reason: string
     by: string
     approvedBy: string
     soFar: string
     whole: string
}

export function refundMessage(
     alert: RefundAlert,
     copy: RefundCopy,
     fill: (template: string, values: Record<string, string>) => string,
): string {
     const t = telegramText
     const who = [fill(copy.by, { name: alert.by })]
     // A manager refunding on their own approval: named once
     if (alert.approvedBy && alert.approvedBy !== alert.by)
          who.push(fill(copy.approvedBy, { name: alert.approvedBy }))
     return [
          `↩️ <b>${t(fill(copy.refunded, { amount: alert.amount }))}</b> · ${t(alert.restaurant)} · ${t(alert.outlet)}`,
          [alert.where, alert.invoice, alert.at].filter(Boolean).map(t).join(' · '),
          `${t(alert.method)} ${t(alert.amount)} · ${t(alert.number)}`,
          t(fill(copy.reason, { reason: [alert.reason, alert.note].filter(Boolean).join(' · ') })),
          who.map(t).join(' · '),
          t(
               alert.whole
                    ? fill(copy.whole, { paid: alert.paid })
                    : fill(copy.soFar, { refunded: alert.refunded, paid: alert.paid }),
          ),
     ].join('\n')
}
