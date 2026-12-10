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
