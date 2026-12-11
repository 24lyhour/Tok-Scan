/** Stock transfers (Module 17 spec §3.6) — limits and values shared by the collection, validation and forms. */
export const STOCK_TRANSFER_LIMITS = {
     note: 200,
     lines: 50,
     /** One line, in base units */
     quantityMax: 10_000_000,
} as const

/**
 * sent = out of the sending location, on its way to another branch · received = in the receiving
 * location (a transfer inside one branch is received at once) · cancelled = sent back before it was
 * received (decided 2026-12-11: no draft step; a shortfall stays visible on the transfer, no
 * automatic waste line)
 */
export const STOCK_TRANSFER_STATUSES = ['sent', 'received', 'cancelled'] as const
export type StockTransferStatus = (typeof STOCK_TRANSFER_STATUSES)[number]
