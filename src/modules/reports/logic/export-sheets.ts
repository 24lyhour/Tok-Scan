/**
 * The Sales summary as sheets — columns, rows, subtotal / total rows — pure. The SAME sheets feed
 * the export preview (a table per sheet) and the .xlsx file, so the preview is exactly the file.
 */
import { PAYMENT_METHODS, type PaymentMethod } from '@/modules/billing/rules'
import type { MoneyTaken } from '@/modules/staff/rules'
import type { AccountId } from '@/modules/tenancy/rules'

import {
     type SalesSummaryReport,
     type ShiftRow,
     splitByShare,
     type SummaryOrder,
} from './sales-summary'

export const EXPORT_SHEETS = [
     'summary',
     'methods',
     'items',
     'orders',
     'staff',
     'collected',
     'payments',
     'shifts',
     'journal',
] as const
export type ExportSheetId = (typeof EXPORT_SHEETS)[number]

export const isExportSheet = (value: unknown): value is ExportSheetId =>
     EXPORT_SHEETS.includes(value as ExportSheetId)

/** How a column is written: money → 2 decimals, right-aligned; int → whole numbers */
export type ColumnKind = 'text' | 'int' | 'money'
export type Column = { header: string; kind: ColumnKind }
export type Cell = string | number | null
export type Row = { cells: Cell[]; style?: 'subtotal' | 'total' }
export type Sheet = { id: ExportSheetId; name: string; columns: Column[]; rows: Row[] }

/** The words the sheets need, in the reader's language */
export type SheetTexts = {
     sheets: Record<ExportSheetId, string>
     columns: {
          day: string
          branch: string
          shift: string
          orders: string
          gross: string
          discounts: string
          refunds: string
          net: string
          serviceCharge: string
          vat: string
          total: string
          cancelled: string
          cancelledValue: string
          staff: string
          item: string
          category: string
          qty: string
          order: string
          time: string
          table: string
          takeaway: string
          /** No table, ate here */
          dining?: string
          status: string
          code: string
          account: string
          debit: string
          credit: string
          memo: string
          member: string
          role: string
          clockIn: string
          clockOut: string
          worked: string
          breaks: string
          served: string
          bills: string
          collected: string
          netTaken: string
          kind: string
          transaction: string
          invoice: string
          method: string
          amount: string
          takenBy: string
          /** Payment methods: how many payments, each method's share of the money */
          paymentsCount: string
          share: string
     }
     /** A payments line's kind */
     kinds: { payment: string; refund: string }
     /** The payment methods' names (Collected by staff) */
     methods: Record<PaymentMethod, string>
     allDay: string
     outside: string
     dayTotal: string
     grandTotal: string
     nobody: string
     noLongerOnMenu: string
     accounts: Record<AccountId, string>
     /** "Sales {day} · {branch}" */
     memo: string
     status: Record<SummaryOrder['status'], string>
}

/**
 * One staff shift of the period (Module 12): the words already in the reader's language, the
 * numbers from its end-of-shift report (null while it is still open).
 */
export type StaffShiftLine = {
     day: string
     branch: string
     staff: string
     role: string
     shift: string
     clockIn: number
     clockOut: number | null
     /** "Closed by the owner", "Still open"… */
     status: string
     workedMinutes: number | null
     breakMinutes: number | null
     served: number | null
     net: number | null
     total: number | null
     /** The money they took (null: still open, or a report saved before 2026-12-04) */
     money?: MoneyTaken | null
}

/** One payment or refund of the period (the "Payments" sheet), who took it */
export type PaymentLine = {
     day: string
     branch: string
     at: number
     kind: 'payment' | 'refund'
     /** TXN-… / RFD-… */
     number: string
     invoice: string
     /** '' = no table (then `eatIn`: Dine-in, else Takeaway) */
     table: string
     eatIn: boolean
     method: PaymentMethod
     /** Refunds negative */
     amount: number
     takenBy: string
}

/**
 * One payment method in the period (Sales Reports → Payment methods, decided 2026-12-07): payments
 * received by it (each part of a split payment on its own), what was given back by it, and the net
 */
export type MethodLine = {
     method: PaymentMethod
     payments: number
     collected: number
     refunds: number
     refunded: number
     net: number
}

/** The payment methods used, in the usual order (cash first), from the period's payments and refunds */
export function methodLines(
     payments: readonly { method: PaymentMethod; amount: number }[],
     refunds: readonly { method: PaymentMethod; amount: number }[],
): MethodLine[] {
     const sum = (list: readonly { amount: number }[]) =>
          Math.round(list.reduce((total, x) => total + x.amount, 0) * 100) / 100
     return PAYMENT_METHODS.flatMap((method) => {
          const paid = payments.filter((p) => p.method === method)
          const back = refunds.filter((r) => r.method === method)
          if (!paid.length && !back.length) return []
          const collected = sum(paid)
          const refunded = sum(back)
          return [
               {
                    method,
                    payments: paid.length,
                    collected,
                    refunds: back.length,
                    refunded,
                    net: Math.round((collected - refunded) * 100) / 100,
               },
          ]
     })
}

/** One person's money in the period (the "Collected by staff" sheet): who, then what they took */
export type CollectedLine = { name: string } & MoneyTaken

/** 465 → "7:45" (hours:minutes — sorts and reads well in a spreadsheet) */
export const hoursClock = (minutes: number) =>
     `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`

/** A shift's name for people: its own, "All day", or "Outside shifts" */
export function shiftLabel(
     shift: { key: string; name: string } | null,
     t: Pick<SheetTexts, 'allDay' | 'outside'>,
) {
     if (!shift) return t.outside
     return shift.key === 'all-day' || !shift.name ? t.allDay : shift.name
}

/** The token the export's shift filter uses: the same shift name across branches */
export const shiftToken = (shift: { key: string; name: string } | null) =>
     !shift ? 'outside' : shift.key === 'all-day' || !shift.name ? 'all-day' : shift.name

const fill = (template: string, values: Record<string, string>) =>
     template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? `{${key}}`)

/**
 * The chosen sheets, in the usual order. `multiBranch` adds a Branch column; `timeOf` writes an
 * order's time ("14:05", restaurant time).
 */
export function buildSheets(
     report: SalesSummaryReport,
     ids: readonly ExportSheetId[],
     t: SheetTexts,
     {
          multiBranch,
          timeOf,
          staffShifts = [],
          collected = [],
          payments = [],
          methods = [],
     }: {
          multiBranch: boolean
          timeOf: (ms: number) => string
          /** Every staff shift of the period (the "Staff shifts" sheet) */
          staffShifts?: readonly StaffShiftLine[]
          /** The money each person took (the "Collected by staff" sheet) */
          collected?: readonly CollectedLine[]
          /** Every payment and refund (the "Payments" sheet) */
          payments?: readonly PaymentLine[]
          /** The period's payment methods (the "Payment methods" sheet) */
          methods?: readonly MethodLine[]
     },
): Sheet[] {
     const c = t.columns
     const branch = (name: string): Cell[] => (multiBranch ? [name] : [])
     const branchColumn: Column[] = multiBranch ? [{ header: c.branch, kind: 'text' }] : []
     const money = (header: string): Column => ({ header, kind: 'money' })
     const int = (header: string): Column => ({ header, kind: 'int' })
     const text = (header: string): Column => ({ header, kind: 'text' })

     const amounts = (a: Omit<ShiftRow, 'outlet' | 'day' | 'shift'>): Cell[] => [
          a.orders,
          a.gross,
          a.discounts,
          a.refunds,
          a.net,
          a.serviceCharge,
          a.vat,
          a.total,
          a.cancelled,
          a.cancelledValue,
     ]
     const amountColumns: Column[] = [
          int(c.orders),
          money(c.gross),
          money(c.discounts),
          money(c.refunds),
          money(c.net),
          money(c.serviceCharge),
          money(c.vat),
          money(c.total),
          int(c.cancelled),
          money(c.cancelledValue),
     ]

     const build: Record<ExportSheetId, () => Omit<Sheet, 'id' | 'name'>> = {
          summary: () => ({
               columns: [text(c.day), ...branchColumn, text(c.shift), ...amountColumns],
               rows: [
                    ...report.days.flatMap((d) => [
                         ...report.shifts
                              .filter((r) => r.day === d.day && r.outlet.id === d.outlet.id)
                              .map((r) => ({
                                   cells: [
                                        r.day,
                                        ...branch(r.outlet.name),
                                        shiftLabel(r.shift, t),
                                        ...amounts(r),
                                   ],
                              })),
                         {
                              cells: [d.day, ...branch(d.outlet.name), t.dayTotal, ...amounts(d)],
                              style: 'subtotal' as const,
                         },
                    ]),
                    {
                         cells: [t.grandTotal, ...branch(''), '', ...amounts(report.total)],
                         style: 'total' as const,
                    },
               ],
          }),
          methods: () => {
               const all = sumOf(methods.map((l) => l.collected))
               // Whole percentages that add up to exactly 100 (largest remainder)
               const shares =
                    all > 0
                         ? splitByShare(
                                1,
                                methods.map((l) => l.collected),
                           )
                         : []
               const share = (i: number) => (all > 0 ? `${Math.round(shares[i]! * 100)}%` : '')
               return {
                    columns: [
                         text(c.method),
                         int(c.paymentsCount),
                         money(c.collected),
                         text(c.share),
                         money(c.refunds),
                         money(c.netTaken),
                    ],
                    rows: [
                         ...methods.map((l, i) => ({
                              cells: [
                                   t.methods[l.method],
                                   l.payments,
                                   l.collected,
                                   share(i),
                                   l.refunded || null,
                                   l.net,
                              ],
                         })),
                         {
                              cells: [
                                   t.grandTotal,
                                   methods.reduce((n, l) => n + l.payments, 0),
                                   all,
                                   all > 0 ? '100%' : '',
                                   sumOf(methods.map((l) => l.refunded)),
                                   sumOf(methods.map((l) => l.net)),
                              ],
                              style: 'total' as const,
                         },
                    ],
               }
          },
          items: () => ({
               columns: [text(c.item), text(c.category), int(c.qty), money(c.gross)],
               rows: [
                    ...report.items.map((i) => ({
                         cells: [i.name, i.category ?? t.noLongerOnMenu, i.quantity, i.gross],
                    })),
                    {
                         cells: [
                              t.grandTotal,
                              '',
                              report.items.reduce((s, i) => s + i.quantity, 0),
                              report.total.gross,
                         ],
                         style: 'total' as const,
                    },
               ],
          }),
          orders: () => ({
               columns: [
                    text(c.order),
                    text(c.day),
                    text(c.time),
                    ...branchColumn,
                    text(c.shift),
                    text(c.table),
                    text(c.status),
                    text(c.staff),
                    money(c.gross),
                    money(c.serviceCharge),
                    money(c.vat),
                    money(c.total),
               ],
               rows: report.orders.map((o) => ({
                    cells: [
                         o.number,
                         o.businessDay,
                         timeOf(o.placedAt),
                         ...branch(o.outlet.name),
                         shiftLabel(o.shift, t),
                         o.takeaway ? (o.eatIn && c.dining ? c.dining : c.takeaway) : o.table,
                         t.status[o.status],
                         o.servedBy ?? '',
                         o.subtotal,
                         o.serviceCharge,
                         o.vat,
                         o.total,
                    ],
               })),
          }),
          staff: () => ({
               columns: [text(c.staff), int(c.orders), money(c.net), money(c.total)],
               rows: [
                    ...report.staff.map((s) => ({
                         cells: [s.name ?? t.nobody, s.orders, s.net, s.total],
                    })),
                    {
                         cells: [
                              t.grandTotal,
                              report.total.orders,
                              report.total.net,
                              report.total.total,
                         ],
                         style: 'total' as const,
                    },
               ],
          }),
          collected: () => {
               // A column per method used in the period
               const used = PAYMENT_METHODS.filter((id) =>
                    collected.some((l) => l.byMethod.some((x) => x.method === id)),
               )
               const of = (l: CollectedLine, id: PaymentMethod) =>
                    l.byMethod.find((x) => x.method === id)?.total ?? null
               return {
                    columns: [
                         text(c.member),
                         int(c.bills),
                         ...used.map((id) => money(t.methods[id])),
                         money(c.collected),
                         money(c.refunds),
                         money(c.netTaken),
                    ],
                    rows: [
                         ...collected.map((l) => ({
                              cells: [
                                   l.name,
                                   l.bills,
                                   ...used.map((id) => of(l, id)),
                                   l.collected,
                                   l.refunded || null,
                                   l.net,
                              ],
                         })),
                         {
                              cells: [
                                   t.grandTotal,
                                   collected.reduce((n, l) => n + l.bills, 0),
                                   ...used.map((id) => sumOf(collected.map((l) => of(l, id) ?? 0))),
                                   sumOf(collected.map((l) => l.collected)),
                                   sumOf(collected.map((l) => l.refunded)),
                                   sumOf(collected.map((l) => l.net)),
                              ],
                              style: 'total' as const,
                         },
                    ],
               }
          },
          payments: () => ({
               columns: [
                    text(c.day),
                    ...branchColumn,
                    text(c.time),
                    text(c.kind),
                    text(c.transaction),
                    text(c.invoice),
                    text(c.table),
                    text(c.method),
                    money(c.amount),
                    text(c.takenBy),
               ],
               rows: [
                    ...payments.map((l) => ({
                         cells: [
                              l.day,
                              ...branch(l.branch),
                              timeOf(l.at),
                              t.kinds[l.kind],
                              l.number,
                              l.invoice,
                              l.table || (l.eatIn && c.dining ? c.dining : c.takeaway),
                              t.methods[l.method],
                              l.amount,
                              l.takenBy,
                         ],
                    })),
                    {
                         cells: [
                              t.grandTotal,
                              ...branch(''),
                              '',
                              '',
                              '',
                              '',
                              '',
                              '',
                              sumOf(payments.map((l) => l.amount)),
                              '',
                         ],
                         style: 'total' as const,
                    },
               ],
          }),
          shifts: () => {
               // The money they took: only when a shift of the period has it (reports saved
               // before 2026-12-04 don't), a column per method used
               const withMoney = staffShifts.some((l) => l.money)
               const used = PAYMENT_METHODS.filter((id) =>
                    staffShifts.some((l) => l.money?.byMethod.some((x) => x.method === id)),
               )
               const of = (l: StaffShiftLine, id: PaymentMethod) =>
                    l.money ? (l.money.byMethod.find((x) => x.method === id)?.total ?? null) : null
               const moneyColumns: Column[] = withMoney
                    ? [
                           int(c.bills),
                           ...used.map((id) => money(t.methods[id])),
                           money(c.collected),
                           money(c.refunds),
                           money(c.netTaken),
                      ]
                    : []
               const moneyCells = (l: StaffShiftLine): Cell[] =>
                    withMoney
                         ? [
                                l.money?.bills ?? null,
                                ...used.map((id) => of(l, id)),
                                l.money?.collected ?? null,
                                l.money?.refunded || null,
                                l.money?.net ?? null,
                           ]
                         : []
               const moneyTotals: Cell[] = withMoney
                    ? [
                           staffShifts.reduce((n, l) => n + (l.money?.bills ?? 0), 0),
                           ...used.map((id) => sumOf(staffShifts.map((l) => of(l, id) ?? 0))),
                           sumOf(staffShifts.map((l) => l.money?.collected ?? 0)),
                           sumOf(staffShifts.map((l) => l.money?.refunded ?? 0)),
                           sumOf(staffShifts.map((l) => l.money?.net ?? 0)),
                      ]
                    : []
               return {
                    columns: [
                         text(c.day),
                         ...branchColumn,
                         text(c.member),
                         text(c.role),
                         text(c.shift),
                         text(c.clockIn),
                         text(c.clockOut),
                         text(c.worked),
                         text(c.breaks),
                         int(c.served),
                         money(c.net),
                         money(c.total),
                         ...moneyColumns,
                         text(c.status),
                    ],
                    rows: [
                         ...staffShifts.map((l) => ({
                              cells: [
                                   l.day,
                                   ...branch(l.branch),
                                   l.staff,
                                   l.role,
                                   l.shift,
                                   timeOf(l.clockIn),
                                   l.clockOut === null ? '' : timeOf(l.clockOut),
                                   l.workedMinutes === null ? '' : hoursClock(l.workedMinutes),
                                   l.breakMinutes === null ? '' : hoursClock(l.breakMinutes),
                                   l.served,
                                   l.net,
                                   l.total,
                                   ...moneyCells(l),
                                   l.status,
                              ],
                         })),
                         {
                              cells: [
                                   t.grandTotal,
                                   ...branch(''),
                                   '',
                                   '',
                                   '',
                                   '',
                                   '',
                                   hoursClock(
                                        staffShifts.reduce((n, l) => n + (l.workedMinutes ?? 0), 0),
                                   ),
                                   hoursClock(
                                        staffShifts.reduce((n, l) => n + (l.breakMinutes ?? 0), 0),
                                   ),
                                   staffShifts.reduce((n, l) => n + (l.served ?? 0), 0),
                                   sumOf(staffShifts.map((l) => l.net ?? 0)),
                                   sumOf(staffShifts.map((l) => l.total ?? 0)),
                                   ...moneyTotals,
                                   '',
                              ],
                              style: 'total' as const,
                         },
                    ],
               }
          },
          journal: () => ({
               columns: [
                    text(c.day),
                    ...branchColumn,
                    text(c.code),
                    text(c.account),
                    money(c.debit),
                    money(c.credit),
                    text(c.memo),
               ],
               rows: [
                    ...report.journal.map((l) => ({
                         cells: [
                              l.day,
                              ...branch(l.outlet.name),
                              l.code,
                              t.accounts[l.account],
                              l.debit || null,
                              l.credit || null,
                              fill(t.memo, { day: l.day, branch: l.outlet.name }),
                         ],
                    })),
                    {
                         cells: [
                              t.grandTotal,
                              ...branch(''),
                              '',
                              '',
                              sumOf(report.journal.map((l) => l.debit)),
                              sumOf(report.journal.map((l) => l.credit)),
                              '',
                         ],
                         style: 'total' as const,
                    },
               ],
          }),
     }

     return EXPORT_SHEETS.filter((id) => ids.includes(id)).map((id) => ({
          id,
          name: t.sheets[id],
          ...build[id](),
     }))
}

const sumOf = (values: readonly number[]) =>
     Math.round(values.reduce((sum, v) => sum + v, 0) * 100) / 100
