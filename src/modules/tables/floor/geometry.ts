/**
 * Floor plan maths — pure functions (no React, no Konva), so they are easy to test.
 * Coordinates are the floor's own units (FLOOR: 1200 × 800), never screen pixels.
 */
import { FLOOR, type TableShape } from '../collections/tables/constants'

export type Point = { x: number; y: number }
export type Size = { width: number; height: number }

/** A tile's size on the plan, by shape (round tables are drawn as a circle in this box) */
export const TILE_SIZE: Record<TableShape, Size> = {
     square: { width: 80, height: 80 },
     round: { width: 80, height: 80 },
     long: { width: 160, height: 80 },
}

/** Room between auto-placed tables, and from the walls */
const GAP = 60
const MARGIN = 40

/** Snap to the floor grid, then keep the whole tile inside the room. */
export function placeOnFloor(point: Point, shape: TableShape): Point {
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
 * Every table's position: its saved one, or — never moved yet — the next free spot in rows from
 * the top-left (skipping spots taken by moved tables). Keeps the input order.
 */
export function layoutTables<T extends { shape: TableShape; position: Point | null }>(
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
