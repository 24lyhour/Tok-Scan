/**
 * Module 10 — Tables & QR codes (guide p.15). Tenant- and outlet-scoped.
 * Layout: the CRUD module standard (docs/ARCHITECTURE.md).
 *
 *   collections/   data: tables (shape, floor position, QR key)        ← payload.ts
 *   validation/    error codes + Zod schemas (table drawer, table move)
 *   types/         derived types (database, values, forms, screens)
 *   floor/         the owner's floor plan /tables: zones, drag to move (react-konva), table drawer
 *   components/    QrCode · TableStatusGrid
 *   qr.ts          QR links + SVG drawing
 *   status.ts      table statuses + their colours
 *
 * Public API — what routes in src/app and other modules' pages import. Client forms and helpers
 * in other modules import the browser-safe entry `@/modules/tables/rules` instead.
 */
export * from './rules'
export { TablesPage, tablesMetadata } from './floor/page'
/** Server: an outlet's tables with their floor positions (for a <SeatLayer> on any page) */
export { floorOf, loadMenuOptions, loadOutletTables } from './floor/data'
