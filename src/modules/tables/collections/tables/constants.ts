/** Defaults and limits shared by the collection, the floor plan and the onboarding "Tables & QR" step. */
import {
     FLOOR,
     isSeatRotation,
     SEAT_ROTATIONS,
     SEAT_SHAPES,
     type SeatRotation,
     type SeatShape,
} from '@/shared/components/seat-layers/geometry'

export const TABLE_DEFAULTS = { zone: 'Indoor', seats: 4, shape: 'square', rotation: 0 } as const
export const TABLE_LIMITS = { perOutlet: 200, zone: 40, seats: 40 } as const

/** Table shapes on the floor plan — the shared seat layer's shapes (guide p.15) */
export const TABLE_SHAPES = SEAT_SHAPES
export type TableShape = SeatShape

/** Which way a table faces (degrees clockwise) */
export const TABLE_ROTATIONS = SEAT_ROTATIONS
export type TableRotation = SeatRotation
export { isSeatRotation }

/** The floor plan's room (1200 × 800 units, 20-unit grid) — positions are saved in these units */
export { FLOOR }
