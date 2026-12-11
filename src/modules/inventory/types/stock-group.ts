/**
 * Stock groups types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collection's constants.ts, form types from validation/.
 */
import type { StockGroup } from '@/payload-types'

/** Database: one stock group */
export type { StockGroup }

/** Allowed values */
export type { UsualStockGroup } from '../collections/stock-groups/constants'

/** Errors and form results */
export type { StockGroupErrorCode, StockGroupFormState } from '../validation/stock-group.errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { StockGroupField, StockGroupInput } from '../validation/stock-group.schema'

/** A group as lists and forms use it (tabs, the item form's choices) */
export type StockGroupOption = Pick<StockGroup, 'id' | 'name' | 'sortOrder'>

/** Screens: a row of the /inventory/groups list — with how many items in use are in it */
export type StockGroupRow = StockGroupOption & { items: number }
