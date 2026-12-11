/** Recipes (Module 17 spec §3.8) — limits shared by the collection, validation and forms. Plain data. */
export const RECIPE_LIMITS = {
     /** Ingredients in one dish */
     lines: 40,
     /** One line, in the stock item's base unit (g, ml, piece) */
     quantityMax: 100_000,
} as const
