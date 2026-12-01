/**
 * Tables types in one place — DERIVED only (docs/ARCHITECTURE.md, "Type safety"). Database
 * shapes come from payload-types.ts, values from constants.ts, form types from validation/.
 */
import type { Table } from '@/payload-types'

import type { TableShape } from '../collections/tables/constants'
import type { Point } from '../floor/geometry'
import type { TableStatus } from '../status'

/** Database: one table */
export type { Table }

/** Allowed values */
export type { TableShape } from '../collections/tables/constants'
export type { TableStatus } from '../status'

/** Errors and form results */
export type { TablesErrorCode, TablesFormState } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { TableField, TableInput } from '../validation/table.schema'
export type { PositionInput } from '../validation/position.schema'

/* ───────── Screens: what the floor plan shows ───────── */

/** A table on the floor plan — also everything its edit drawer needs */
export type FloorTable = Pick<Table, 'id' | 'label' | 'number'> & {
     zone: string
     seats: number
     shape: TableShape
     /** Saved spot on the plan; null = never moved (placed automatically) */
     position: Point | null
     status: TableStatus
     /** The link its QR code opens */
     qrUrl: string
}

/** A zone tab (Indoor · 16) */
export type FloorZone = { name: string; tables: number }
