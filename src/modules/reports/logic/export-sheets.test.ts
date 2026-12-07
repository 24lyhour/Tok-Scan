import { describe, expect, it } from 'vitest'

import { ACCOUNT_DEFAULTS } from '@/modules/tenancy/rules'

import {
     buildSheets,
     EXPORT_SHEETS,
     methodLines,
     shiftLabel,
     shiftToken,
     type SheetTexts,
} from './export-sheets'
import { salesSummaryReport, type SummaryOrder } from './sales-summary'

const T: SheetTexts = {
     sheets: {
          summary: 'Summary by shift',
          methods: 'Payment methods',
          items: 'Item sales',
          orders: 'Order list',
          staff: 'Sales by staff',
          collected: 'Collected by staff',
          payments: 'Payments by staff',
          shifts: 'Staff shifts',
          journal: 'Journal',
     },
     columns: {
          day: 'Business day',
          branch: 'Branch',
          shift: 'Shift',
          orders: 'Orders',
          gross: 'Gross sales',
          discounts: 'Discounts',
          refunds: 'Refunds',
          net: 'Net sales',
          serviceCharge: 'Service charge',
          vat: 'VAT',
          total: 'Total collected',
          cancelled: 'Cancelled',
          cancelledValue: 'Cancelled value',
          staff: 'Served by',
          item: 'Item',
          category: 'Category',
          qty: 'Qty',
          order: 'Order',
          time: 'Time',
          table: 'Table',
          takeaway: 'Takeaway',
          status: 'Status',
          code: 'Code',
          account: 'Account',
          debit: 'Debit',
          credit: 'Credit',
          memo: 'Memo',
          member: 'Staff',
          role: 'Role',
          clockIn: 'Clock in',
          clockOut: 'Clock out',
          worked: 'Worked',
          breaks: 'Breaks',
          served: 'Orders served',
          bills: 'Bills paid',
          collected: 'Collected',
          netTaken: 'Net taken',
          kind: 'Type',
          transaction: 'Transaction',
          invoice: 'Invoice',
          method: 'Method',
          amount: 'Amount',
          takenBy: 'Taken by',
          paymentsCount: 'Payments',
          share: 'Share',
     },
     kinds: { payment: 'Payment', refund: 'Refund' },
     methods: { cash: 'Cash', khqr: 'KHQR', aba: 'ABA PayWay', card: 'Card', other: 'Other' },
     allDay: 'All day',
     outside: 'Outside shifts',
     dayTotal: 'Day total',
     grandTotal: 'Total',
     nobody: 'Not recorded',
     noLongerOnMenu: 'No longer on the menu',
     accounts: {
          clearing: 'Payments clearing',
          sales: 'Sales revenue',
          serviceCharge: 'Service charge income',
          vat: 'VAT payable',
     },
     memo: 'Sales {day} · {branch}',
     status: {
          pending: 'New',
          confirmed: 'Accepted',
          preparing: 'Preparing',
          ready: 'Ready',
          served: 'Served',
          completed: 'Completed',
          cancelled: 'Cancelled',
     },
}

const order = (more: Partial<SummaryOrder>): SummaryOrder => ({
     id: 1,
     number: 'ORD-261202-0001',
     outlet: { id: 1, name: 'Main' },
     placedAt: 0,
     businessDay: '2026-12-02',
     shift: { key: 'm', name: 'Morning', position: 0 },
     table: 'T01',
     takeaway: false,
     status: 'served',
     subtotal: 20,
     serviceCharge: 1,
     vat: 2.1,
     total: 23.1,
     servedBy: 'Dara',
     lines: [
          {
               key: 'p1',
               name: 'Fish Amok',
               category: { key: 'c1', name: 'Khmer' },
               quantity: 2,
               revenue: 20,
          },
     ],
     ...more,
})

const report = salesSummaryReport(
     [
          order({}),
          order({
               id: 2,
               number: 'ORD-261202-0002',
               status: 'cancelled',
               servedBy: null,
               placedAt: 5,
          }),
     ],
     ACCOUNT_DEFAULTS,
)
const options = { multiBranch: false, timeOf: () => '09:30' }

describe('buildSheets', () => {
     it('builds the chosen sheets in the usual order', () => {
          expect(
               buildSheets(report, ['journal', 'summary'], T, options).map((s) => s.name),
          ).toEqual(['Summary by shift', 'Journal'])
          expect(buildSheets(report, EXPORT_SHEETS, T, options)).toHaveLength(9)
     })

     it('summary: a row per shift, the day total, the grand total', () => {
          const [summary] = buildSheets(report, ['summary'], T, options)
          expect(summary?.columns.map((c) => c.header).slice(0, 4)).toEqual([
               'Business day',
               'Shift',
               'Orders',
               'Gross sales',
          ])
          expect(
               summary?.rows.map((r) => [
                    r.cells[0],
                    r.cells[1],
                    r.cells[2],
                    r.cells[9],
                    r.cells[10],
                    r.style,
               ]),
          ).toEqual([
               ['2026-12-02', 'Morning', 1, 23.1, 1, undefined],
               ['2026-12-02', 'Day total', 1, 23.1, 1, 'subtotal'],
               ['Total', '', 1, 23.1, 1, 'total'],
          ])
     })

     it('adds a Branch column for all branches', () => {
          const [summary] = buildSheets(report, ['summary'], T, { ...options, multiBranch: true })
          expect(summary?.columns[1]?.header).toBe('Branch')
          expect(summary?.rows[0]?.cells[1]).toBe('Main')
     })

     it('order list: every order, cancelled too, with status and time', () => {
          const [orders] = buildSheets(report, ['orders'], T, options)
          expect(orders?.rows.map((r) => [r.cells[0], r.cells[2], r.cells[5], r.cells[6]])).toEqual(
               [
                    ['ORD-261202-0001', '09:30', 'Served', 'Dara'],
                    ['ORD-261202-0002', '09:30', 'Cancelled', ''],
               ],
          )
     })

     it('journal: codes, names, empty cells instead of 0, balanced totals', () => {
          const [journal] = buildSheets(report, ['journal'], T, options)
          expect(journal?.rows.map((r) => r.cells.slice(1, 5))).toEqual([
               ['1200', 'Payments clearing', 23.1, null],
               ['4000', 'Sales revenue', null, 20],
               ['4100', 'Service charge income', null, 1],
               ['2100', 'VAT payable', null, 2.1],
               ['', '', 23.1, 23.1],
          ])
          expect(journal?.rows[0]?.cells[5]).toBe('Sales 2026-12-02 · Main')
     })
})

describe('Staff shifts sheet', () => {
     const line = {
          day: '2026-12-02',
          branch: 'Main',
          staff: 'Dara',
          role: 'Waiter',
          shift: 'Morning',
          clockIn: 0,
          status: 'Closed by the staff member',
     }
     it('adds the money each shift took, a column per method used', () => {
          const closed = {
               ...line,
               clockOut: 1,
               workedMinutes: 60,
               breakMinutes: 0,
               served: 1,
               net: 10,
               total: 11,
          }
          const [sheet] = buildSheets(report, ['shifts'], T, {
               ...options,
               staffShifts: [
                    {
                         ...closed,
                         money: {
                              bills: 2,
                              payments: 3,
                              collected: 30,
                              byMethod: [
                                   { method: 'cash', total: 20 },
                                   { method: 'khqr', total: 10 },
                              ],
                              refunds: 1,
                              refunded: 2.5,
                              net: 27.5,
                         },
                    },
                    // Saved before the money was: blank
                    { ...closed, staff: 'Sok', money: null },
               ],
          })
          expect(sheet?.columns.map((c) => c.header).slice(-7)).toEqual([
               'Bills paid',
               'Cash',
               'KHQR',
               'Collected',
               'Refunds',
               'Net taken',
               'Status',
          ])
          expect(sheet?.rows.map((r) => r.cells.slice(-7))).toEqual([
               [2, 20, 10, 30, 2.5, 27.5, 'Closed by the staff member'],
               [null, null, null, null, null, null, 'Closed by the staff member'],
               [2, 20, 10, 30, 2.5, 27.5, ''],
          ])
     })
     it('one row per shift (hours as h:mm), an open shift left blank, and the totals', () => {
          const [sheet] = buildSheets(report, ['shifts'], T, {
               ...options,
               staffShifts: [
                    {
                         ...line,
                         clockOut: 1,
                         workedMinutes: 465,
                         breakMinutes: 30,
                         served: 4,
                         net: 40,
                         total: 46.2,
                    },
                    {
                         ...line,
                         staff: 'Sok',
                         clockOut: null,
                         status: 'Still open',
                         workedMinutes: null,
                         breakMinutes: null,
                         served: null,
                         net: null,
                         total: null,
                    },
               ],
          })
          expect(sheet?.name).toBe('Staff shifts')
          expect(sheet?.rows.map((r) => r.cells)).toEqual([
               [
                    '2026-12-02',
                    'Dara',
                    'Waiter',
                    'Morning',
                    '09:30',
                    '09:30',
                    '7:45',
                    '0:30',
                    4,
                    40,
                    46.2,
                    'Closed by the staff member',
               ],
               [
                    '2026-12-02',
                    'Sok',
                    'Waiter',
                    'Morning',
                    '09:30',
                    '',
                    '',
                    '',
                    null,
                    null,
                    null,
                    'Still open',
               ],
               ['Total', '', '', '', '', '', '7:45', '0:30', 4, 40, 46.2, ''],
          ])
     })
})

describe('shiftLabel / shiftToken', () => {
     it('names a shift for people and for the filter', () => {
          expect(shiftLabel(null, T)).toBe('Outside shifts')
          expect(shiftLabel({ key: 'all-day', name: '' }, T)).toBe('All day')
          expect(shiftLabel({ key: 'x', name: 'Night' }, T)).toBe('Night')
          expect(shiftToken(null)).toBe('outside')
          expect(shiftToken({ key: 'all-day', name: '' })).toBe('all-day')
          expect(shiftToken({ key: 'x', name: 'Night' })).toBe('Night')
     })
})

describe('the Collected by staff sheet', () => {
     it('has a column per method used, and the totals', () => {
          const [sheet] = buildSheets(report, ['collected'], T, {
               multiBranch: false,
               timeOf: () => '',
               collected: [
                    {
                         name: 'Dara',
                         bills: 3,
                         payments: 4,
                         collected: 40,
                         byMethod: [
                              { method: 'cash', total: 25 },
                              { method: 'khqr', total: 15 },
                         ],
                         refunds: 1,
                         refunded: 5,
                         net: 35,
                    },
                    {
                         name: 'Owner',
                         bills: 1,
                         payments: 1,
                         collected: 8.5,
                         byMethod: [{ method: 'card', total: 8.5 }],
                         refunds: 0,
                         refunded: 0,
                         net: 8.5,
                    },
               ],
          })
          expect(sheet.columns.map((c) => c.header)).toEqual([
               'Staff',
               'Bills paid',
               'Cash',
               'KHQR',
               'Card',
               'Collected',
               'Refunds',
               'Net taken',
          ])
          expect(sheet.rows.map((r) => r.cells)).toEqual([
               ['Dara', 3, 25, 15, null, 40, 5, 35],
               ['Owner', 1, null, null, 8.5, 8.5, null, 8.5],
               ['Total', 4, 25, 15, 8.5, 48.5, 5, 43.5],
          ])
     })
})

describe('the Payments by staff sheet', () => {
     it('a line per payment and refund (refunds minus), with who took it, and the total', () => {
          const [sheet] = buildSheets(report, ['payments'], T, {
               multiBranch: false,
               timeOf: () => '12:00',
               payments: [
                    {
                         day: '2026-12-04',
                         branch: 'Main',
                         at: 1,
                         kind: 'payment',
                         number: 'TXN-1',
                         invoice: 'INV-1',
                         table: 'T1',
                         eatIn: false,
                         method: 'cash',
                         amount: 12,
                         takenBy: 'Dara',
                    },
                    {
                         day: '2026-12-04',
                         branch: 'Main',
                         at: 2,
                         kind: 'refund',
                         number: 'RFD-1',
                         invoice: 'INV-2',
                         table: '',
                         eatIn: false,
                         method: 'khqr',
                         amount: -3,
                         takenBy: 'Owner',
                    },
               ],
          })
          expect(sheet.columns.map((c) => c.header)).toEqual([
               'Business day',
               'Time',
               'Type',
               'Transaction',
               'Invoice',
               'Table',
               'Method',
               'Amount',
               'Taken by',
          ])
          expect(sheet.rows.map((r) => r.cells)).toEqual([
               ['2026-12-04', '12:00', 'Payment', 'TXN-1', 'INV-1', 'T1', 'Cash', 12, 'Dara'],
               ['2026-12-04', '12:00', 'Refund', 'RFD-1', 'INV-2', 'Takeaway', 'KHQR', -3, 'Owner'],
               ['Total', '', '', '', '', '', '', 9, ''],
          ])
     })
})

describe('the Payment methods sheet (decided 2026-12-07)', () => {
     it('sums payments and refunds per method, cash first, with each share', () => {
          const methods = methodLines(
               [
                    { method: 'khqr', amount: 30 },
                    { method: 'cash', amount: 50 },
                    { method: 'cash', amount: 20 },
               ],
               [{ method: 'cash', amount: 5 }],
          )
          expect(methods).toEqual([
               { method: 'cash', payments: 2, collected: 70, refunds: 1, refunded: 5, net: 65 },
               { method: 'khqr', payments: 1, collected: 30, refunds: 0, refunded: 0, net: 30 },
          ])
          const [sheet] = buildSheets(report, ['methods'], T, {
               multiBranch: false,
               timeOf: () => '',
               methods,
          })
          expect(sheet.columns.map((c) => c.header)).toEqual([
               'Method',
               'Payments',
               'Collected',
               'Share',
               'Refunds',
               'Net taken',
          ])
          expect(sheet.rows.map((r) => r.cells)).toEqual([
               ['Cash', 2, 70, '70%', 5, 65],
               ['KHQR', 1, 30, '30%', null, 30],
               ['Total', 3, 100, '100%', 5, 95],
          ])
     })

     it('lists a method used only for a refund', () => {
          expect(methodLines([], [{ method: 'card', amount: 4 }])).toEqual([
               { method: 'card', payments: 0, collected: 0, refunds: 1, refunded: 4, net: -4 },
          ])
     })
})

describe('Payment methods: shares', () => {
     it('add up to exactly 100%', () => {
          const methods = methodLines(
               [
                    { method: 'cash', amount: 1 },
                    { method: 'khqr', amount: 1 },
                    { method: 'card', amount: 1 },
               ],
               [],
          )
          const [sheet] = buildSheets(report, ['methods'], T, {
               multiBranch: false,
               timeOf: () => '',
               methods,
          })
          const shares = sheet.rows.slice(0, 3).map((r) => r.cells[3])
          expect(shares).toEqual(['34%', '33%', '33%'])
     })
})
