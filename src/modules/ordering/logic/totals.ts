/**
 * Order money, pure — the server always recomputes it from the database prices (never the phone's).
 * Calculation order (outlet settings): subtotal → service charge → VAT. Cents, rounded half up.
 */
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'

export type TaxSettings = {
     serviceChargePercent: number | null
     vatPercent: number | null
}

export type Totals = { subtotal: number; serviceCharge: number; vat: number; total: number }

const cents = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

/** One line: (dish price + chosen options) × quantity */
export const lineTotal = (unitPrice: number, quantity: number) => cents(unitPrice * quantity)

export function orderTotals(lines: readonly { lineTotal: number }[], taxes: TaxSettings): Totals {
     const subtotal = cents(lines.reduce((sum, l) => sum + l.lineTotal, 0))
     const serviceCharge = cents((subtotal * (taxes.serviceChargePercent ?? 0)) / 100)
     const vat = cents(((subtotal + serviceCharge) * (taxes.vatPercent ?? 0)) / 100)
     return { subtotal, serviceCharge, vat, total: cents(subtotal + serviceCharge + vat) }
}

/** A branch's tax switches (Outlet → taxes) → the percentages that apply (switched off = null) */
export function taxSettingsOf(
     taxes:
          | {
                 vatEnabled?: boolean | null
                 vatPercent?: number | null
                 serviceChargeEnabled?: boolean | null
                 serviceChargePercent?: number | null
            }
          | null
          | undefined,
): TaxSettings {
     const t = taxes ?? {}
     return {
          serviceChargePercent:
               (t.serviceChargeEnabled ?? OUTLET_DEFAULTS.serviceChargeEnabled)
                    ? (t.serviceChargePercent ?? OUTLET_DEFAULTS.serviceChargePercent)
                    : null,
          vatPercent:
               (t.vatEnabled ?? OUTLET_DEFAULTS.vatEnabled)
                    ? (t.vatPercent ?? OUTLET_DEFAULTS.vatPercent)
                    : null,
     }
}

/**
 * The taxes an order pays: a Takeaway has no service charge (guide p.18 "Dine-in only"); Dining
 * does, at a table or not (the New sale Dining tab, decided 2026-12-04).
 */
export const taxesFor = (taxes: TaxSettings, type: 'dine_in' | 'takeaway'): TaxSettings =>
     type === 'takeaway' ? { ...taxes, serviceChargePercent: 0 } : taxes
