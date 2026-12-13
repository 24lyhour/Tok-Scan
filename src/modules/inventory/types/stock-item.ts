/**
 * Stock items types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collection's constants.ts, form types from validation/.
 */
import type { StockItem } from '@/payload-types'

/** Database: one stock item */
export type { StockItem }

/** Allowed values */
export type { StockItemStatus, StockUnit } from '../collections/stock-items/constants'

/** Errors and form results */
export type { StockItemErrorCode, StockItemFormState } from '../validation/stock-item.errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { StockItemField, StockItemInput } from '../validation/stock-item.schema'

/** Screens: a row of the /inventory/items list (and what its edit form starts from) */
export type StockItemRow = Pick<
     StockItem,
     | 'id'
     | 'name'
     | 'sku'
     | 'baseUnit'
     | 'buyUnit'
     | 'buyFactor'
     | 'averageCost'
     | 'minLevel'
     | 'status'
> & {
     /** Its group's id; null = no group */
     group: number | null
     /** The outlets that keep it (Available in) */
     outlets: number[]
}
