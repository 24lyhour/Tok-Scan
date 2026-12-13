/** English — the source of truth for Inventory → Products (inventory module): km and zh must match it. */
export const inventoryProducts = {
     meta: { title: 'Products' },
     /** `{branch}`, `{location}` */
     intro: 'How many portions {branch} can still make of each dish from what is in {location} (where served orders take their stock), worked out from its recipe.',
     noSalesLocation: 'Choose the location served orders take stock from to see the portions left.',
     chooseSalesLocation: 'Choose a sales location',
     tabsLabel: 'Show',
     tabs: { all: 'All', low: 'Low', out: 'Out', missing: 'No recipe' },
     searchPlaceholder: 'Search dishes',
     noMatch: 'No dishes match.',
     noProducts: 'No dishes on the menu yet.',
     tableCaption: 'Portions left per dish',
     soldLabel: 'Sold in',
     soldPeriods: { today: 'Today', week: 'Last 7 days' },
     totalDishes: 'Total · {count} dishes',
     columns: {
          product: 'Dish',
          category: 'Category',
          portions: 'Portions left',
          limit: 'Runs out first',
          sold: { today: 'Sold today', week: 'Sold · 7 days' },
     },
     low: 'Low',
     out: 'Out',
     /** `{quantity}` */
     onHand: '({quantity} left)',
     setRecipe: 'Set recipe',
     draft: 'Draft',
}

export type InventoryProductsContent = typeof inventoryProducts
