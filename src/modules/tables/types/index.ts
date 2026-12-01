/**
 * Tables types in one place — DERIVED only (docs/ARCHITECTURE.md, "Type safety"). Database
 * shapes come from payload-types.ts, values from constants.ts, form types from validation/.
 */
import type { Table } from '@/payload-types'

import type { TableRotation, TableShape } from '../collections/tables/constants'
import type { Point } from '@/shared/components/seat-layers/geometry'
import type { TableStatus } from '../status'

/** Database: one table */
export type { Table }

/** Allowed values */
export type { TableRotation, TableShape } from '../collections/tables/constants'
export type { TableStatus } from '../status'

/** Errors and form results */
export type { TablesErrorCode, TablesFormState } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { TableField, TableInput } from '../validation/table.schema'
export type { PositionInput } from '../validation/position.schema'
export type { AssignMenuInput } from '../validation/menu.schema'

/* ───────── Screens: what the floor plan shows ───────── */

/**
 * A table as the floor plan needs it (Tables page, and later Orders / POS). `toSeatItem` turns it
 * into an item for the shared <SeatLayer>. Other modules add the live status and the bill.
 */
export type FloorPlanTable = Pick<Table, 'id' | 'label'> & {
     seats: number
     shape: TableShape
     /** Saved spot on the plan; null = never moved (placed automatically) */
     position: Point | null
     /** Which way it faces (degrees clockwise) */
     rotation: TableRotation
     status: TableStatus
     /** Second line under the label — default "4 seats"; Orders can show the open bill ("$27.50") */
     caption?: string
}

/** A table on the Tables page — also everything its edit drawer needs */
export type FloorTable = FloorPlanTable &
     Pick<Table, 'number'> & {
          zone: string
          /** The link its QR code opens */
          qrUrl: string
          /** The menu its guests always see; null = Auto (the menu on now) */
          menu: number | null
     }

/** A menu in the "Menu" dropdowns, its name already in the reader's language */
export type MenuOption = { id: number; name: string }

/** A zone tab (Indoor · 16) */
export type FloorZone = { name: string; tables: number }
