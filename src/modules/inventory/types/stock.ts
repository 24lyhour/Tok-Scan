/**
 * Stock types (levels, ledger, adjustments) — DERIVED only (docs/ARCHITECTURE.md, "Type safety").
 */
import type { StockLevel, StockMovement } from '@/payload-types'

export type { StockLevel, StockMovement }
export type { StockMovementKind } from '../collections/stock-movements/constants'
export type { AdjustMode } from '../logic/stock'
export type { StockAdjustErrorCode, StockAdjustFormState } from '../validation/stock-adjust.errors'
export type { StockAdjustField, StockAdjustInput } from '../validation/stock-adjust.schema'

import type { TranslatedText } from '@/shared/i18n/translated-text'

import type { StockUnit } from '../collections/stock-items/constants'
import type { StockMovementKind } from '../collections/stock-movements/constants'

/** A stock item as the Stock tab shows it */
export type StockItemOption = {
     id: number
     name: TranslatedText
     baseUnit: StockUnit
     averageCost: number
     minLevel: number | null
}

/** A location of this branch */
export type StockLocationOption = { id: number; name: string }

/** On hand: item → location → quantity */
export type StockOnHand = Record<number, Record<number, number>>

/** A ledger line on the Stock tab */
export type StockMovementRow = {
     id: number
     at: string
     kind: StockMovementKind
     item: number
     location: number
     quantity: number
     /** The cost per base unit it moved at (Movements tab: the Value column) */
     unitCost?: number
     reason: string | null
     by: string
}

/** Σ over every line the tab, search and filters match (not just this page) */
export type MovementSums = {
     /** Σ quantity × unit cost: what went in (+) or out (−) in money */
     value: number
     /** Σ quantity: only meaningful when one item is chosen (one unit) */
     quantity: number
}
