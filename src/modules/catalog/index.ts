/**
 * Module 8 — Menu / Catalogue (docs/modules/08-menu.md · guide p.9, S02–S03)
 * Layout: the CRUD module standard (docs/ARCHITECTURE.md).
 *
 *   collections/   data: categories · products (+ option groups), constants, hooks   ← payload.ts
 *   validation/    error codes + Zod schemas for the forms
 *   types/         derived types (database, values, forms, screens)
 *   menu/          the owner's Menu page (/menu): categories panel, dishes table, forms
 *   server/        menu context (owner/admin check) · Payload error → error code
 *
 * Public API — what routes in src/app and other modules import.
 */
export * from './collections/categories/constants'
export * from './collections/products/constants'
export type * from './types'
export { MenuPage, menuMetadata } from './menu/page'
export { loadGuestMenu } from './server/guest-menu'
