/**
 * BROWSER-SAFE entry of the tables module: constants, QR helpers, statuses, Zod schemas and the
 * small QR / status components — no server code. Other modules' forms and helpers import this;
 * pages import the public entry (`@/modules/tables`). Inside this module, import relatively.
 */
export { QrCode } from './components/qr-code'
export { TableStatusGrid, type GridTable } from './components/table-status-grid'
export { TableStatusLegend } from './components/table-status-legend'
/** A table → an item for the shared <SeatLayer> (@/shared/components/seat-layers) */
export { toSeatItem } from './components/seat-item'
export * from './collections/tables/constants'
export { buildTableQrUrl, khqrSvg, newQrKey, qrSvg, tableLabel } from './qr'
export {
     TABLE_STATUS_COLORS,
     TABLE_STATUS_STYLES,
     TABLE_STATUSES,
     tableStatusColor,
     type TableStatus,
} from './status'
export { TABLE_FIELDS, tableSchema } from './validation/table.schema'
export { TABLES_ERROR_CODES, validate as validateTable } from './validation/errors'
export type * from './types'
