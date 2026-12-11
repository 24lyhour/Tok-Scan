/** Goods received (Module 17 spec §3.5) — limits and values shared by the collection, validation and forms. */
export const STOCK_RECEIPT_LIMITS = {
     supplier: 80,
     invoiceRef: 40,
     lines: 50,
     /** One line, in buying units */
     quantityMax: 100_000,
     /** USD for one buying unit */
     costMax: 100_000,
} as const

/** received = stock added · cancelled = undone by a new ledger line (later) */
export const STOCK_RECEIPT_STATUSES = ['received', 'cancelled'] as const
export type StockReceiptStatus = (typeof STOCK_RECEIPT_STATUSES)[number]
