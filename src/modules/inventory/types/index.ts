/**
 * Inventories types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collection's constants.ts, form types from validation/.
 */
import type { Inventory } from '@/payload-types'

/** Database: one inventory */
export type { Inventory }

/** Allowed values */
export type { InventoryStatus } from '../collections/inventories/constants'

/** Errors and form results */
export type { InventoryErrorCode, InventoryFormState } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { InventoryField, InventoryInput } from '../validation/inventory.schema'

/** Screens: a row of the /inventory list */
export type InventoryRow = Pick<Inventory, 'id' | 'name' | 'status'>
