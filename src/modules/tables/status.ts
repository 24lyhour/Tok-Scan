import { COLORS, type ColorToken } from '@/shared/config/colors'

/**
 * Table status (guide p.8 "Live tables", p.14 POS) — one colour per status, used by every
 * table grid (dashboard, POS, orders). The Orders module will set the status; today every
 * table is `available`.
 */
export const TABLE_STATUSES = ['available', 'occupied', 'ordering', 'awaiting'] as const
export type TableStatus = (typeof TABLE_STATUSES)[number]

export const TABLE_STATUS_STYLES: Record<TableStatus, string> = {
     available: 'bg-success/10 text-success',
     occupied: 'bg-info/10 text-info',
     ordering: 'bg-progress/10 text-progress',
     awaiting: 'bg-warning/15 text-warning',
}

/** The same colours as plain values, for the floor plan canvas (Konva can't use classes) */
export const TABLE_STATUS_COLORS: Record<TableStatus, ColorToken> = {
     available: 'success',
     occupied: 'info',
     ordering: 'progress',
     awaiting: 'warning',
}

/** A status colour as a CSS colour value */
export const tableStatusColor = (status: TableStatus) => COLORS[TABLE_STATUS_COLORS[status]]
