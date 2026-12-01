/**
 * Seat layer maths — pure functions and constants (no React, no Konva), so they are easy to test
 * and safe anywhere (server, collections, browser). Coordinates are the floor's own units
 * (FLOOR: 1200 × 800), never screen pixels.
 */

/**
 * The floor's own coordinates: a 1200 × 800 room, whatever the screen size (the canvas scales it
 * to fit). Items snap to a 20-unit grid so they line up.
 */
export const FLOOR = { width: 1200, height: 800, grid: 20 } as const

/** Item shapes: square or round tables, long = a table for 6+ (guide p.15) */
export const SEAT_SHAPES = ['square', 'round', 'long'] as const
export type SeatShape = (typeof SEAT_SHAPES)[number]

export type Point = { x: number; y: number }
export type Size = { width: number; height: number }

/** A table top's size on the plan, by shape (round tables are a circle in this box). Chairs
 *  stand around it, outside the box. */
export const TILE_SIZE: Record<SeatShape, Size> = {
     square: { width: 100, height: 100 },
     round: { width: 100, height: 100 },
     long: { width: 160, height: 100 },
}

/** One chair: a small rounded bar, `GAP` away from the table edge */
export const CHAIR = { width: 26, height: 12, gap: 6 } as const
/** Never draw more chairs than this around one table (the seat count is written on it anyway) */
const MAX_CHAIRS = 12

/** A chair's middle (relative to the table's top-left) and its turn in degrees */
export type ChairSpot = Point & { rotation: number }

/** Room between auto-placed tables, and from the walls */
const GAP = 60
const MARGIN = 40

/** Snap to the floor grid, then keep the whole tile inside the room. */
export function placeOnFloor(point: Point, shape: SeatShape): Point {
     const { width, height } = TILE_SIZE[shape]
     const snap = (v: number) => Math.round(v / FLOOR.grid) * FLOOR.grid
     const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max)
     return {
          x: clamp(snap(point.x), FLOOR.width - width),
          y: clamp(snap(point.y), FLOOR.height - height),
     }
}

const overlaps = (a: Point & Size, b: Point & Size) =>
     a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/**
 * Every item's position: its saved one, or — never moved yet — the next free spot in rows from
 * the top-left (skipping spots taken by moved tables). Keeps the input order.
 */
export function layoutSeats<T extends { shape: SeatShape; position: Point | null }>(
     tables: readonly T[],
): (T & { at: Point })[] {
     const taken: (Point & Size)[] = tables.flatMap((t) =>
          t.position ? [{ ...t.position, ...TILE_SIZE[t.shape] }] : [],
     )
     const cell = TILE_SIZE.long.width + GAP
     const row = TILE_SIZE.square.height + GAP
     const perRow = Math.max(1, Math.floor((FLOOR.width - MARGIN) / cell))
     let next = 0

     return tables.map((t) => {
          if (t.position) return { ...t, at: t.position }
          const size = TILE_SIZE[t.shape]
          for (;;) {
               const spot = {
                    x: MARGIN + (next % perRow) * cell,
                    y: MARGIN + Math.floor(next / perRow) * row,
                    ...size,
               }
               next++
               // Past the bottom wall: stack in the last row rather than loop forever
               if (spot.y + size.height > FLOOR.height || !taken.some((r) => overlaps(r, spot))) {
                    const at = placeOnFloor(spot, t.shape)
                    taken.push({ ...at, ...size })
                    return { ...t, at }
               }
          }
     })
}

/**
 * Where to draw a table's chairs: around a round table; on a square table's four sides in turn;
 * on a long table's long sides first, then its ends. Never more than fit on a side.
 */
export function chairSpots(shape: SeatShape, seats: number): ChairSpot[] {
     const { width: w, height: h } = TILE_SIZE[shape]
     const out = CHAIR.gap + CHAIR.height / 2
     const count = Math.min(Math.max(0, Math.floor(seats)), MAX_CHAIRS)

     if (shape === 'round') {
          const r = w / 2
          return Array.from({ length: count }, (_, i) => {
               const angle = -90 + (360 / count) * i
               const rad = (angle * Math.PI) / 180
               return {
                    x: r + Math.cos(rad) * (r + out),
                    y: r + Math.sin(rad) * (r + out),
                    rotation: angle + 90,
               }
          })
     }

     type Side = 'top' | 'bottom' | 'left' | 'right'
     const length = (side: Side) => (side === 'top' || side === 'bottom' ? w : h)
     const room = (side: Side) => Math.floor(length(side) / (CHAIR.width + 12))
     // A long table seats people along its long sides before its ends; a square one all round
     const phases: Side[][] =
          shape === 'long'
               ? [
                      ['top', 'bottom'],
                      ['left', 'right'],
                 ]
               : [['top', 'bottom', 'left', 'right']]
     const perSide: Record<Side, number> = { top: 0, bottom: 0, left: 0, right: 0 }
     let placed = 0
     for (const sides of phases) {
          for (let i = 0; placed < count; i++) {
               const open = sides.filter((side) => perSide[side] < room(side))
               if (open.length === 0) break
               const side = sides[i % sides.length]!
               if (perSide[side] < room(side)) {
                    perSide[side]++
                    placed++
               }
          }
     }

     const along = (side: Side, n: number, k: number) => (length(side) * (k + 1)) / (n + 1)
     return (['top', 'bottom', 'left', 'right'] as const).flatMap((side) =>
          Array.from({ length: perSide[side] }, (_, k) => {
               const p = along(side, perSide[side], k)
               if (side === 'top') return { x: p, y: -out, rotation: 0 }
               if (side === 'bottom') return { x: p, y: h + out, rotation: 0 }
               if (side === 'left') return { x: -out, y: p, rotation: 90 }
               return { x: w + out, y: p, rotation: 90 }
          }),
     )
}
