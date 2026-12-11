/** Recipe types — DERIVED only (docs/ARCHITECTURE.md, "Type safety"). */
import type { Recipe } from '@/payload-types'
import type { TranslatedText } from '@/shared/i18n/translated-text'

import type { StockUnit } from '../collections/stock-items/constants'

export type { Recipe }
export type { RecipeErrorCode, RecipeFormState } from '../validation/recipe.errors'
export type { RecipeField, RecipeInput } from '../validation/recipe.schema'

/** A stock item a recipe can use (archived ones only to show old lines) */
export type RecipeItemOption = {
     id: number
     name: TranslatedText
     baseUnit: StockUnit
     averageCost: number
     archived: boolean
}

/** A menu dish on the Recipes tab, with its recipe and what it costs */
export type RecipeRow = {
     product: { id: number; name: TranslatedText; price: number; draft: boolean }
     lines: { item: number; quantity: number }[]
     cost: number
     margin: { amount: number; percent: number | null }
}
