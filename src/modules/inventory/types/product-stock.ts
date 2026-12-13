import type { TranslatedText } from '@/shared/i18n/translated-text'

import type { StockUnit } from '../collections/stock-items/constants'

/** A dish on Inventory → Products: how many portions the stock can still make */
export type ProductStockRow = {
     /** `photo`: the dish photo's address, null = none */
     product: { id: number; name: TranslatedText; draft: boolean; photo: string | null }
     category: TranslatedText | null
     /** Whole portions from the sales location; null = no recipe */
     portions: number | null
     /** The item that runs out first, and what the sales location has of it */
     limit: { name: TranslatedText; baseUnit: StockUnit; onHand: number } | null
     /** One of its items is low in the branch (at or below its low level, like the Stock tab) */
     low: boolean
     /** Portions sold at the branch in the chosen days (served / completed, POS and QR menu) */
     sold: number
}
