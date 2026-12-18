/**
 * Stocktake types (Module 17 spec §3.7) — DERIVED only (docs/ARCHITECTURE.md, "Type safety").
 */
import type { Stocktake } from '@/payload-types'

import type { StocktakeStatus } from '../collections/stocktakes/constants'
import type { StockGroupOption } from './stock-group'
import type { StockItemOption, StockOnHand } from './stock'

export type { Stocktake, StocktakeStatus }
export type { StocktakeErrorCode, StocktakeFormState } from '../validation/stocktake.errors'
export type {
     StartStocktakeField,
     StartStocktakeInput,
     StocktakeCountsField,
} from '../validation/stocktake.schema'

/** An item as the count screen shows it: with its group (counted shelf by shelf) */
export type StocktakeItem = StockItemOption & { group: number | null }

/** A location of this branch a count can be of */
export type StocktakeLocation = { id: number; name: string; archived: boolean }

/** A stocktake as the Stocktakes tab lists it */
export type StocktakeRow = {
     id: number
     number: string
     status: StocktakeStatus
     location: number
     note: string | null
     startedAt: string
     by: string
     /** Last time counts were saved */
     countedAt: string | null
     completedAt: string | null
     completedBy: string | null
     /** Completed: Σ difference × cost, USD (− = missing) */
     value: number | null
     lines: {
          item: number
          expected: number
          counted: number | null
          difference: number | null
          /** USD per base unit at Complete */
          unitCost: number | null
     }[]
}

export type StocktakesData = {
     stocktakes: StocktakeRow[]
     locations: StocktakeLocation[]
     items: StocktakeItem[]
     groups: StockGroupOption[]
     /** This branch's stock now: the review compares the counts with it */
     onHand: StockOnHand
}
