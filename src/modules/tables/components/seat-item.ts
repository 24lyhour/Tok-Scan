import type { SeatLayerItem } from '@/shared/components/seat-layers'

import { tableStatusColor } from '../status'
import type { FloorPlanTable } from '../types'

/**
 * A table → an item for the shared <SeatLayer> (`@/shared/components/seat-layers`), coloured by
 * its status. Orders / POS map their tables with this, adding the live status and the bill caption.
 */
export function toSeatItem(table: FloorPlanTable): SeatLayerItem {
     const { id, label, shape, seats, position, rotation, status, caption } = table
     return {
          id,
          label,
          shape,
          seats,
          position,
          rotation,
          color: tableStatusColor(status),
          ...(caption ? { caption } : {}),
     }
}
