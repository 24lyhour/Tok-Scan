/**
 * Invoices (Module 3): one per payment of a table visit's orders. Status per design-guide §7 #25:
 * Unpaid → Partial → Paid (→ Refunded). The first version saves an invoice when it is paid in full.
 */
export const INVOICE_STATUSES = ['unpaid', 'partial', 'paid', 'refunded'] as const
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]
