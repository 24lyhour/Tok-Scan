/**
 * The Sales summary as sheets — columns, rows, subtotal / total rows — pure. The SAME sheets feed
 * the export preview (a table per sheet) and the .xlsx file, so the preview is exactly the file.
 */
import type { AccountId } from '@/modules/tenancy/rules'

import type { SalesSummaryReport, ShiftRow, SummaryOrder } from './sales-summary'

export const EXPORT_SHEETS = ['summary', 'items', 'orders', 'staff', 'journal'] as const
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
          status: string
          code: string
          account: string
          debit: string
          credit: string
          memo: string
     }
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
     { multiBranch, timeOf }: { multiBranch: boolean; timeOf: (ms: number) => string },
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
                         o.table,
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
