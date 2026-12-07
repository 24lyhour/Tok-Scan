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
 * ones are counted apart). With billing (decided 2026-12-07): a paid order carries its share of its
 * bill's discount, and the bill's service charge and VAT (worked out after the discount); refunds
 * are money given back, counted in the business day and shift they were given back — their sales
 * part in Refunds, their service charge and VAT taken off those columns.
 *   net = gross − discounts − refunds        total collected = net + service charge + VAT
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
     /** Its share of its bill's discount (0 = none). Service charge, VAT and total are then the
      *  bill's, after the discount */
     discount?: number
     serviceCharge: number
     vat: number
     total: number
     /** Who served it (the staff member's name), null when nobody did yet */
     servedBy: string | null
     lines: readonly ReportLine[]
}

/**
 * Money given back (Billing → refund), in the business day and shift it was given back. A refund
 * gives back part of a bill — its sales, service charge and VAT alike — so it is split like its bill
 * (`net` + `serviceCharge` + `vat` = `amount`; no bill = all sales).
 */
export type SummaryRefund = {
     outlet: { id: number; name: string }
     businessDay: string
     /** null = given back while no shift was on */
     shift: { key: string; name: string; position: number } | null
     amount: number
     net: number
     serviceCharge: number
     vat: number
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
     const discount = o.discount ?? 0
     return {
          ...ZERO,
          orders: 1,
          gross: o.subtotal,
          discounts: discount,
          net: cents(o.subtotal - discount),
          serviceCharge: o.serviceCharge,
          vat: o.vat,
          total: o.total,
     }
}

/**
 * A refund's part: its sales part in Refunds and off net sales, its service charge and VAT off
 * theirs, the whole amount off what was collected
 */
const refundAmounts = (r: SummaryRefund): Amounts => ({
     ...ZERO,
     refunds: r.net,
     net: -r.net,
     serviceCharge: -r.serviceCharge,
     vat: -r.vat,
     total: -r.amount,
})

/** A refund split like its bill: sales (after discount), service charge, VAT — exact to the cent */
export function splitRefund(
     amount: number,
     bill: { net: number; serviceCharge: number; vat: number } | null,
): Pick<SummaryRefund, 'net' | 'serviceCharge' | 'vat'> {
     if (!bill || bill.net + bill.serviceCharge + bill.vat <= 0) {
          return { net: amount, serviceCharge: 0, vat: 0 }
     }
     const [net, serviceCharge, vat] = splitByShare(amount, [
          bill.net,
          bill.serviceCharge,
          bill.vat,
     ])
     return { net: net!, serviceCharge: serviceCharge!, vat: vat! }
}

/**
 * Splits an amount by weights, exact to the cent (largest remainder): a bill's discount, service
 * charge or VAT over its orders by their subtotals. No weight (all 0) → evenly.
 */
export function splitByShare(amount: number, weights: readonly number[]): number[] {
     if (weights.length === 0) return []
     const sum = weights.reduce((total, w) => total + w, 0)
     const shares = sum > 0 ? weights.map((w) => w / sum) : weights.map(() => 1 / weights.length)
     const totalCents = Math.round(amount * 100)
     const raw = shares.map((share) => share * totalCents)
     const parts = raw.map(Math.floor)
     let left = totalCents - parts.reduce((total, p) => total + p, 0)
     const order = raw
          .map((value, index) => ({ index, rest: value - Math.floor(value) }))
          .sort((a, b) => b.rest - a.rest || a.index - b.index)
     for (const { index } of order) {
          if (left <= 0) break
          parts[index]! += 1
          left -= 1
     }
     return parts.map((p) => p / 100)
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

/**
 * Per branch · business day · shift, sorted by day, branch, the shifts' order (outside last). A
 * shift with only refunds (money given back for an earlier day's order) has a row too.
 */
export function shiftRows(
     orders: readonly SummaryOrder[],
     refunds: readonly SummaryRefund[] = [],
): ShiftRow[] {
     const groups = new Map<
          string,
          { row: Omit<ShiftRow, keyof Amounts>; position: number; parts: Amounts[] }
     >()
     const add = (
          entry: Pick<SummaryOrder, 'outlet' | 'businessDay' | 'shift'>,
          amounts: Amounts,
     ) => {
          const id = `${entry.businessDay}|${entry.outlet.id}|${entry.shift?.key ?? ''}`
          const group = groups.get(id) ?? {
               row: {
                    outlet: entry.outlet,
                    day: entry.businessDay,
                    shift: entry.shift ? { key: entry.shift.key, name: entry.shift.name } : null,
               },
               position: entry.shift?.position ?? Number.MAX_SAFE_INTEGER,
               parts: [],
          }
          group.parts.push(amounts)
          groups.set(id, group)
     }
     for (const o of orders) add(o, amountsOf(o))
     for (const r of refunds) add(r, refundAmounts(r))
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
          row.net = cents(row.net + o.subtotal - (o.discount ?? 0))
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
 * Lines of 0 are left out; days without sales have no entry. An amount below 0 (a day whose refunds
 * are more than its sales) goes on the other side, so the entry always balances.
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
          const clearing = cents(credits.reduce((sum, [, amount]) => sum + amount, 0))
          if (clearing === 0 && credits.every(([, amount]) => amount === 0)) return []
          const line = (account: AccountId, dr: number, cr: number): JournalLine => ({
               day: d.day,
               outlet: d.outlet,
               account,
               code: codes[account],
               debit: dr,
               credit: cr,
          })
          // Debit by nature (clearing) or credit by nature (the others): below 0 → the other side
          const debitLine = (account: AccountId, amount: number) =>
               amount >= 0 ? line(account, amount, 0) : line(account, 0, cents(-amount))
          const creditLine = (account: AccountId, amount: number) =>
               amount >= 0 ? line(account, 0, amount) : line(account, cents(-amount), 0)
          return [
               ...(clearing !== 0 ? [debitLine('clearing', clearing)] : []),
               ...credits
                    .filter(([, amount]) => amount !== 0)
                    .map(([id, amount]) => creditLine(id, amount)),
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
     refunds: readonly SummaryRefund[] = [],
) {
     const shifts = shiftRows(orders, refunds)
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
