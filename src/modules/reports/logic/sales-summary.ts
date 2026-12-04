/**
 * The Sales summary report (finance; Reports → Sales summary + its Excel file), pure. The closing
 * report per business day and shift, numbers that must add up:
 *
 *   shifts   per branch · business day · shift: orders, gross, discounts, refunds, net, service
 *            charge, VAT, total collected, cancelled (count + value) — plus day and grand totals
 *   staff    sales per staff member who served the order (the cashier, once billing exists)
 *   items    units and gross sales per dish
 *   journal  one balanced entry per branch per day: Dr clearing = Cr sales + service + VAT
 *   orders   every order behind the numbers, cancelled ones included, to check the totals
 *
 * Sold = served or completed (cancelled and unfinished orders are left out of sales; cancelled
 * ones are counted apart). Discounts and refunds are 0 until Billing & Payments (Module 3).
 */
import type { OrderStatus } from '@/modules/ordering/rules'
import type { AccountId } from '@/modules/tenancy/rules'

import { SOLD_STATUSES, type ReportLine } from './sales-report'

export type SummaryOrder = {
     id: number
     number: string
     outlet: { id: number; name: string }
     /** ms */
     placedAt: number
     /** "2026-12-02" */
     businessDay: string
     /** null = placed while no shift was on. `position` sorts a day's shifts */
     shift: { key: string; name: string; position: number } | null
     /** The table's label; '' for a takeaway */
     table: string
     /** No table: taken on the POS (Takeaway, or Dining with `eatIn`) */
     takeaway: boolean
     /** No table, but the guest ate here (the POS New sale Dining tab) */
     eatIn?: boolean
     status: OrderStatus
     subtotal: number
     serviceCharge: number
     vat: number
     total: number
     /** Who served it (the staff member's name), null when nobody did yet */
     servedBy: string | null
     lines: readonly ReportLine[]
}

const cents = (amount: number) => Math.round(amount * 100) / 100
const isSold = (o: SummaryOrder) => SOLD_STATUSES.includes(o.status)

export type Amounts = {
     orders: number
     gross: number
     discounts: number
     refunds: number
     net: number
     serviceCharge: number
     vat: number
     total: number
     cancelled: number
     cancelledValue: number
}

const ZERO: Amounts = {
     orders: 0,
     gross: 0,
     discounts: 0,
     refunds: 0,
     net: 0,
     serviceCharge: 0,
     vat: 0,
     total: 0,
     cancelled: 0,
     cancelledValue: 0,
}

/** One order's part of the amounts */
function amountsOf(o: SummaryOrder): Amounts {
     if (o.status === 'cancelled') return { ...ZERO, cancelled: 1, cancelledValue: o.total }
     if (!isSold(o)) return ZERO
     return {
          ...ZERO,
          orders: 1,
          gross: o.subtotal,
          net: o.subtotal,
          serviceCharge: o.serviceCharge,
          vat: o.vat,
          total: o.total,
     }
}

/** Adds amounts up (to the cent) */
export function addAmounts(list: readonly Amounts[]): Amounts {
     const sum = (key: keyof Amounts) => list.reduce((total, a) => total + a[key], 0)
     return {
          orders: sum('orders'),
          gross: cents(sum('gross')),
          discounts: cents(sum('discounts')),
          refunds: cents(sum('refunds')),
          net: cents(sum('net')),
          serviceCharge: cents(sum('serviceCharge')),
          vat: cents(sum('vat')),
          total: cents(sum('total')),
          cancelled: sum('cancelled'),
          cancelledValue: cents(sum('cancelledValue')),
     }
}

export type ShiftRow = Amounts & {
     outlet: { id: number; name: string }
     day: string
     /** null = outside shifts */
     shift: { key: string; name: string } | null
}
export type DayTotal = Amounts & { outlet: { id: number; name: string }; day: string }

/** Per branch · business day · shift, sorted by day, branch, the shifts' order (outside last) */
export function shiftRows(orders: readonly SummaryOrder[]): ShiftRow[] {
     const groups = new Map<
          string,
          { row: Omit<ShiftRow, keyof Amounts>; position: number; parts: Amounts[] }
     >()
     for (const o of orders) {
          const id = `${o.businessDay}|${o.outlet.id}|${o.shift?.key ?? ''}`
          const group = groups.get(id) ?? {
               row: {
                    outlet: o.outlet,
                    day: o.businessDay,
                    shift: o.shift ? { key: o.shift.key, name: o.shift.name } : null,
               },
               position: o.shift?.position ?? Number.MAX_SAFE_INTEGER,
               parts: [],
          }
          group.parts.push(amountsOf(o))
          groups.set(id, group)
     }
     return [...groups.values()]
          .sort(
               (a, b) =>
                    a.row.day.localeCompare(b.row.day) ||
                    a.row.outlet.name.localeCompare(b.row.outlet.name) ||
                    a.row.outlet.id - b.row.outlet.id ||
                    a.position - b.position,
          )
          .map((g) => ({ ...g.row, ...addAmounts(g.parts) }))
}

/** Each branch's total per business day (from its shift rows) */
export function dayTotals(rows: readonly ShiftRow[]): DayTotal[] {
     const days = new Map<
          string,
          { outlet: { id: number; name: string }; day: string; parts: Amounts[] }
     >()
     for (const row of rows) {
          const id = `${row.day}|${row.outlet.id}`
          const day = days.get(id) ?? { outlet: row.outlet, day: row.day, parts: [] }
          day.parts.push(row)
          days.set(id, day)
     }
     return [...days.values()].map((d) => ({
          outlet: d.outlet,
          day: d.day,
          ...addAmounts(d.parts),
     }))
}

export type StaffRow = { name: string | null; orders: number; net: number; total: number }

/** Sold orders per staff member who served them (null = nobody recorded), biggest first */
export function staffRows(orders: readonly SummaryOrder[]): StaffRow[] {
     const rows = new Map<string, StaffRow>()
     for (const o of orders.filter(isSold)) {
          const id = o.servedBy ?? ''
          const row = rows.get(id) ?? { name: o.servedBy, orders: 0, net: 0, total: 0 }
          row.orders += 1
          row.net = cents(row.net + o.subtotal)
          row.total = cents(row.total + o.total)
          rows.set(id, row)
     }
     return [...rows.values()].sort(
          (a, b) =>
               Number(a.name === null) - Number(b.name === null) ||
               b.net - a.net ||
               (a.name ?? '').localeCompare(b.name ?? ''),
     )
}

/** `category` null = the dish is no longer on the menu */
export type ItemRow = {
     key: string
     name: string
     category: string | null
     quantity: number
     gross: number
}

/** Units and gross sales per dish (sold orders), most sold first */
export function itemRows(orders: readonly SummaryOrder[]): ItemRow[] {
     const rows = new Map<string, ItemRow>()
     for (const line of orders.filter(isSold).flatMap((o) => o.lines)) {
          const row = rows.get(line.key) ?? {
               key: line.key,
               name: line.name,
               category: line.category?.name ?? null,
               quantity: 0,
               gross: 0,
          }
          row.quantity += line.quantity
          row.gross = cents(row.gross + line.revenue)
          rows.set(line.key, row)
     }
     return [...rows.values()].sort(
          (a, b) => b.quantity - a.quantity || b.gross - a.gross || a.name.localeCompare(b.name),
     )
}

export type JournalLine = {
     day: string
     outlet: { id: number; name: string }
     account: AccountId
     code: string
     debit: number
     credit: number
}

/**
 * One entry per branch per business day:
 *   Dr clearing (total collected)  =  Cr sales (net) + Cr service charge + Cr VAT payable
 * Lines of 0 are left out; days without sales have no entry.
 */
export function journal(
     days: readonly DayTotal[],
     codes: Record<AccountId, string>,
): JournalLine[] {
     return days.flatMap((d) => {
          const credits: [AccountId, number][] = [
               ['sales', d.net],
               ['serviceCharge', d.serviceCharge],
               ['vat', d.vat],
          ]
          const debit = cents(credits.reduce((sum, [, amount]) => sum + amount, 0))
          if (debit === 0) return []
          const line = (account: AccountId, dr: number, cr: number): JournalLine => ({
               day: d.day,
               outlet: d.outlet,
               account,
               code: codes[account],
               debit: dr,
               credit: cr,
          })
          return [
               line('clearing', debit, 0),
               ...credits
                    .filter(([, amount]) => amount > 0)
                    .map(([id, amount]) => line(id, 0, amount)),
          ]
     })
}

/** Debits = credits? (the journal must always balance) */
export const isBalanced = (lines: readonly JournalLine[]) =>
     cents(lines.reduce((sum, l) => sum + l.debit - l.credit, 0)) === 0

/** Everything the Sales summary shows and exports */
export function salesSummaryReport(
     orders: readonly SummaryOrder[],
     codes: Record<AccountId, string>,
) {
     const shifts = shiftRows(orders)
     const days = dayTotals(shifts)
     const lines = journal(days, codes)
     return {
          shifts,
          days,
          total: addAmounts(days),
          staff: staffRows(orders),
          items: itemRows(orders),
          journal: lines,
          balanced: isBalanced(lines),
          orders: [...orders].sort((a, b) => a.placedAt - b.placedAt || a.id - b.id),
     }
}
export type SalesSummaryReport = ReturnType<typeof salesSummaryReport>
