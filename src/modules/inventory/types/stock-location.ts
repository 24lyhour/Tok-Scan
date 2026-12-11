/**
 * Stock locations types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collection's constants.ts, form types from validation/.
 */
import type { StockLocation } from '@/payload-types'

/** Database: one stock location */
export type { StockLocation }

/** Allowed values */
export type {
     StockLocationKind,
     StockLocationStatus,
} from '../collections/stock-locations/constants'

/** Errors and form results */
export type {
     StockLocationErrorCode,
     StockLocationFormState,
} from '../validation/stock-location.errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { StockLocationField, StockLocationInput } from '../validation/stock-location.schema'

/** Screens: a row of the /inventory/locations list */
export type StockLocationRow = Pick<
     StockLocation,
     'id' | 'name' | 'kind' | 'salesDefault' | 'status'
>
