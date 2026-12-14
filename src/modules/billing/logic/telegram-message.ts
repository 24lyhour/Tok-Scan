/**
 * The Telegram alert for a paid bill (Settings → Notifications, decided 2026-12-14): pure, so it
 * is unit-tested; texts come from the restaurant's language (settings → notifications.message).
 *
 *   💰 $24.50 paid · Kiri · Main
 *   Table T03 · INV-KIRI-2612-00042
 *   KHQR $10.00 · Cash $14.50
 *   By Dara · 14 Dec 2026, 14:32
 */
import { telegramText } from '@/shared/lib/telegram'

export type PaidBillAlert = {
     restaurant: string
     outlet: string
     invoice: string
     total: string
     /** "Table T03", or "Counter sale" with no table */
     where: string
     /** Each payment: its method's name and amount */
     payments: { method: string; amount: string }[]
     by: string
     at: string
}

export function paidBillMessage(
     alert: PaidBillAlert,
     copy: { paid: string; by: string },
     fill: (template: string, values: Record<string, string>) => string,
): string {
     const t = telegramText
     return [
          `💰 <b>${t(fill(copy.paid, { amount: alert.total }))}</b> · ${t(alert.restaurant)} · ${t(alert.outlet)}`,
          `${t(alert.where)} · ${t(alert.invoice)}`,
          alert.payments.map((p) => `${t(p.method)} ${t(p.amount)}`).join(' · '),
          `${t(fill(copy.by, { name: alert.by }))} · ${t(alert.at)}`,
     ].join('\n')
}
