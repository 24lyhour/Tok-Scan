/** English — the source of truth for recipes (inventory module): km and zh must match it. */
import type { RecipeErrorCode } from '@/modules/inventory'

export const inventoryRecipes = {
     meta: { title: 'Recipes' },
     intro: 'What each dish uses from stock — and what it costs you to make.',
     filterLabel: 'Show',
     filters: { all: 'All dishes', missing: 'No recipe', set: 'With recipe' },
     searchPlaceholder: 'Search dishes',
     noMatch: 'No dishes match.',
     columns: {
          dish: 'Dish',
          lines: 'Ingredients',
          price: 'Price',
          cost: 'Cost',
          margin: 'Margin',
          actions: 'Actions',
     },
     noItems: 'Recipes use your stock items. Add them first.',
     addItems: 'Add stock items',
     noDishes: 'No dishes on your menu yet.',
     noRecipe: 'No recipe yet',
     draft: 'Draft',
     set: 'Set recipe',
     edit: 'Edit recipe',
     form: {
          /** `{dish}` */
          title: 'Recipe · {dish}',
          intro: 'One line per ingredient, in its stock unit. Each dish sold will later take these out of stock.',
          lines: 'Ingredients',
          /** `{n}` */
          itemN: 'Ingredient {n}',
          /** `{n}` */
          quantityN: 'Quantity of ingredient {n}',
          /** `{n}` */
          removeN: 'Remove ingredient {n}',
          pickItem: 'Choose a stock item…',
          addLine: 'Add ingredient',
          price: 'Menu price',
          cost: 'Cost',
          margin: 'Margin',
          costHint: 'Cost uses each stock item’s average cost; goods received keep it up to date.',
          save: 'Save recipe',
          saving: 'Saving…',
     },
     errors: {
          required: 'Choose a stock item for each line.',
          numberInvalid: 'Each line needs a quantity above zero.',
          duplicate: 'Each stock item only once per recipe.',
          tooMany: 'Too many ingredients for one dish.',
          notFound: 'This dish or a stock item is not available any more. Reload the page.',
          generic: 'Something went wrong. Please try again.',
     } satisfies Record<RecipeErrorCode, string>,
}

export type InventoryRecipesContent = typeof inventoryRecipes
