import type { Messages } from '@/i18n/messages'
import { lineTotal } from '@/modules/ordering/rules'
import { interpolate } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'

import type { BillLine } from '../../logic/bill'
import {
     type OfflineRound,
     type OfflineSale,
     type OfflineSaleLine,
     type OfflineTab,
     saleBillTotals,
     tabBill,
} from '../../logic/offline-sale'
import type { PrintJob, PrintLine } from './offline-print'

/**
 * What the offline register prints, built the same way when a sale is paid and when it is printed
 * again from Orders: the kitchen ticket of a sale or of a table's round, and the guest's receipt.
 */

type Billing = Messages['billing']

/** A sale's dishes on paper, in the print's language */
export const saleLines = (lines: readonly OfflineSaleLine[], locale: Locale): PrintLine[] =>
     lines.map((line) => ({
          quantity: line.quantity,
          name: pickText(line.name, locale),
          options: line.options.map((o) => pickText(o.choice, locale)),
          note: line.note,
          amount: lineTotal(line.unitPrice, line.quantity),
     }))

/** A bill's lines on paper (the same dish ordered twice is one line) */
export const billPrintLines = (lines: readonly BillLine[]): PrintLine[] =>
     lines.map((line) => ({
          quantity: line.quantity,
          name: line.name,
          options: line.options,
          note: '',
          amount: line.amount,
     }))

/** Who a sale is for, on paper: Dining / Takeaway, and the guest's name or tag */
export const saleForWho = (sale: Pick<OfflineSale, 'type' | 'guestTag'>, m: Billing) =>
     [sale.type === 'dine_in' ? m.receipt.dining : m.receipt.takeaway, sale.guestTag]
          .filter(Boolean)
          .join(' · ')

/** A table's name: "Table 4" */
export const tableName = (label: string, m: Billing) => interpolate(m.desk.table, { label })

/** A sale on paper: its kitchen ticket (branches with the Kitchen Display), its receipt, or both */
export function saleJob(
     sale: OfflineSale,
     m: Billing,
     locale: Locale,
     print: { kitchen: boolean; receipt: boolean },
): PrintJob {
     const forWho = saleForWho(sale, m)
     const lines = saleLines(sale.lines, locale)
     return {
          id: `${sale.id}-${Date.now()}`,
          kitchen: print.kitchen
               ? { forWho, ref: sale.receipt, at: sale.at, lines, note: sale.note }
               : null,
          receipt: print.receipt
               ? {
                      number: sale.receipt,
                      at: sale.at,
                      forWho,
                      by: sale.by,
                      lines,
                      totals: saleBillTotals(sale),
                      rate: sale.rate,
                      cash: sale.cash,
                 }
               : null,
     }
}

/** A table's round on paper: its kitchen ticket (#1, #2 … on that table) */
export function roundJob(
     tab: Pick<OfflineTab, 'table'>,
     round: OfflineRound,
     index: number,
     m: Billing,
     locale: Locale,
): PrintJob {
     return {
          id: `${round.id}-${Date.now()}`,
          kitchen: {
               forWho: tableName(tab.table.label, m),
               ref: `#${index + 1}`,
               at: round.at,
               lines: saleLines(round.lines, locale),
               note: round.note,
          },
          receipt: null,
     }
}

/** A table paid offline on paper: its receipt (null: not paid yet) */
export function tabReceiptJob(tab: OfflineTab, m: Billing, locale: Locale): PrintJob | null {
     if (!tab.paid) return null
     const bill = tabBill(tab, locale)
     return {
          id: `${tab.id}-paid-${Date.now()}`,
          kitchen: null,
          receipt: {
               number: tab.paid.receipt,
               at: tab.paid.at,
               forWho: tableName(tab.table.label, m),
               by: tab.paid.by,
               lines: billPrintLines(bill.lines),
               totals: bill.totals,
               rate: tab.paid.rate,
               cash: tab.paid.cash,
          },
     }
}

/** Dishes taken off a table's round on paper: a "Removed" ticket for the kitchen */
export function removedJob(
     tab: Pick<OfflineTab, 'table'>,
     index: number,
     line: OfflineSaleLine,
     reason: string,
     m: Billing,
     locale: Locale,
): PrintJob {
     return {
          id: `removed-${Date.now()}`,
          kitchen: {
               forWho: tableName(tab.table.label, m),
               ref: `#${index + 1}`,
               at: new Date().toISOString(),
               lines: saleLines([line], locale),
               note: reason,
               removed: true,
          },
          receipt: null,
     }
}
