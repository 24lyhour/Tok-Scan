/** Defaults and limits shared by the collection, the floor plan and the onboarding "Tables & QR" step. */
export const TABLE_DEFAULTS = { zone: 'Indoor', seats: 4, shape: 'square' } as const
export const TABLE_LIMITS = { perOutlet: 200, zone: 40, seats: 40 } as const

/** Table shapes on the floor plan (guide p.15: square or round tiles; long = a table for 6+) */
export const TABLE_SHAPES = ['square', 'round', 'long'] as const
export type TableShape = (typeof TABLE_SHAPES)[number]

/**
 * The floor plan's own coordinates: a 1200 × 800 room, whatever the screen size (the canvas
 * scales it to fit). Tables snap to a 20-unit grid so they line up.
 */
export const FLOOR = { width: 1200, height: 800, grid: 20 } as const
