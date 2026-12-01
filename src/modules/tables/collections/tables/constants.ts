/** Defaults and limits shared by the collection, the floor plan and the onboarding "Tables & QR" step. */
import { FLOOR, SEAT_SHAPES, type SeatShape } from '@/shared/components/seat-layers/geometry'

export const TABLE_DEFAULTS = { zone: 'Indoor', seats: 4, shape: 'square' } as const
export const TABLE_LIMITS = { perOutlet: 200, zone: 40, seats: 40 } as const

/** Table shapes on the floor plan — the shared seat layer's shapes (guide p.15) */
export const TABLE_SHAPES = SEAT_SHAPES
export type TableShape = SeatShape

/** The floor plan's room (1200 × 800 units, 20-unit grid) — positions are saved in these units */
export { FLOOR }
