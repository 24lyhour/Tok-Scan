/**
 * inventory module. Layout: the CRUD module standard (docs/ARCHITECTURE.md).
 *
 *   collections/   data (+ constants)                         ← payload.ts
 *   validation/    error codes + Zod schemas for the forms
 *   types/         derived types (database, values, forms, screens)
 *   inventories/   the /inventory page: list, add, delete
 *
 * Public API — what routes in src/app and other modules import.
 */
export * from './collections/inventories/constants'
export type * from './types'
export { InventoriesPage, inventoriesMetadata } from './inventories/page'

/* Stock items (yarn make:submodule) */
export * from './collections/stock-items/constants'
export type * from './types/stock-item'
export { StockItemsPage, stockItemsMetadata } from './stock-items/page'

/* Stock groups: the restaurant's own groups of items (Module 17 spec §3.1) */
export * from './collections/stock-groups/constants'
export type * from './types/stock-group'
export { StockGroupsPage, stockGroupsMetadata } from './stock-groups/page'

/* Stock locations (yarn make:submodule) */
export * from './collections/stock-locations/constants'
export type * from './types/stock-location'
export { StockLocationsPage, stockLocationsMetadata } from './stock-locations/page'

/* Stock: levels, the ledger, adjustments (Module 17 spec §3.3–3.4) */
export * from './collections/stock-movements/constants'
export type * from './types/stock'
export { StockPage, stockMetadata } from './stock/page'

/* Recipes (Module 17 spec §3.8) */
export * from './collections/recipes/constants'
export type * from './types/recipe'
export { RecipesPage, recipesMetadata } from './recipes/page'
export { ProductStockPage, productStockMetadata } from './product-stock/page'

/* Goods received (Module 17 spec §3.5) */
export * from './collections/stock-receipts/constants'
export type * from './types/receipt'
export { ReceiptsPage, receiptsMetadata } from './receipts/page'

/* Stock transfers (Module 17 spec §3.6) */
export * from './collections/stock-transfers/constants'
export type * from './types/transfer'
export type { TransferErrorCode } from './validation/transfer.errors'
export { TransfersPage, transfersMetadata } from './transfers/page'

/* Stocktakes: count a location (Module 17 spec §3.7) */
export * from './collections/stocktakes/constants'
export type * from './types/stocktake'
export { StocktakesPage, stocktakesMetadata } from './stocktakes/page'

/* The stock ledger tab (Module 17 spec §6) */
export { MovementsPage, movementsMetadata } from './movements/page'
