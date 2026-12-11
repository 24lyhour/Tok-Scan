/** Goods received types — DERIVED only (docs/ARCHITECTURE.md, "Type safety"). */
import type { StockReceipt } from '@/payload-types'
import type { TranslatedText } from '@/shared/i18n/translated-text'

import type { StockUnit } from '../collections/stock-items/constants'

export type { StockReceipt }
export type { StockReceiptStatus } from '../collections/stock-receipts/constants'
export type { ReceiptErrorCode, ReceiptFormState } from '../validation/receipt.errors'
export type { ReceiptField, ReceiptInput } from '../validation/receipt.schema'

/** A delivery on the Receive tab */
export type ReceiptRow = {
     id: number
     number: string
     receivedAt: string
     location: number
     supplier: string | null
     invoiceRef: string | null
     total: number
     by: string
     lines: {
          item: number
          quantity: number
          cost: number
          baseQuantity: number
          buyUnit: string | null
     }[]
}

/** A stock item as the receive form offers it: how it is bought, its current cost */
export type ReceiveItemOption = {
     id: number
     name: TranslatedText
     baseUnit: StockUnit
     buyUnit: string | null
     buyFactor: number
     averageCost: number
     /** Only to name old lines; not offered for new deliveries */
     archived: boolean
}
