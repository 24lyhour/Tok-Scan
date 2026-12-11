/** Every dish, those still without a recipe, those with one */
export const RECIPE_TABS = ['all', 'missing', 'set'] as const
export type RecipeTab = (typeof RECIPE_TABS)[number]
