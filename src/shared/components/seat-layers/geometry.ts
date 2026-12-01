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

/**
 * Item shapes (guide p.15 + common restaurant furniture):
 *   square · round · long (6+) · oval (a long round table) · booth (sofa benches on its long
 *   sides) · bar (a narrow counter with stools along one side)
 */
export const SEAT_SHAPES = ['square', 'round', 'long', 'oval', 'booth', 'bar'] as const
export type SeatShape = (typeof SEAT_SHAPES)[number]

/** Which way an item faces, in degrees clockwise (a bar's stools are on its bottom side at 0°) */
export const SEAT_ROTATIONS = [0, 90, 180, 270] as const
export type SeatRotation = (typeof SEAT_ROTATIONS)[number]

export type Point = { x: number; y: number }
export type Size = { width: number; height: number }
/** Where an item stands (its box's top-left) and which way it faces */
export type Placement = Point & { rotation: SeatRotation }

/** An item's size when facing 0°, by shape. Chairs, benches and stools stand outside it. */
export const TILE_SIZE: Record<SeatShape, Size> = {
     square: { width: 100, height: 100 },
     round: { width: 100, height: 100 },
     long: { width: 160, height: 100 },
     oval: { width: 180, height: 100 },
     booth: { width: 160, height: 80 },
     bar: { width: 200, height: 50 },
}

/** One chair: a small rounded bar, `gap` away from the table edge */
export const CHAIR = { width: 26, height: 12, gap: 6 } as const
/** A bar stool (circle) and a booth's sofa bench (thick bar along a side) */
export const STOOL = { radius: 11 } as const
export const BENCH = { thickness: 22 } as const
/** Never draw more chairs than this around one table (the seat count is written on it anyway) */
const MAX_CHAIRS = 12

/** Room between auto-placed items, and from the walls */
const GAP = 60
const MARGIN = 40

/** The next way to face (a quarter turn clockwise) */
export const nextRotation = (r: SeatRotation): SeatRotation =>
     SEAT_ROTATIONS[(SEAT_ROTATIONS.indexOf(r) + 1) % SEAT_ROTATIONS.length] ?? 0

/** Is this a valid way to face? (saved data is checked with this) */
export const isSeatRotation = (value: unknown): value is SeatRotation =>
     SEAT_ROTATIONS.some((r) => r === value)

/** The box an item takes on the floor: its size, turned (90° / 270° swap width and height) */
export function footprint(shape: SeatShape, rotation: SeatRotation = 0): Size {
     const { width, height } = TILE_SIZE[shape]
     return rotation === 90 || rotation === 270
          ? { width: height, height: width }
          : { width, height }
}

/** Snap to the floor grid, then keep the whole item inside the room. */
export function placeOnFloor(point: Point, shape: SeatShape, rotation: SeatRotation = 0): Point {
     const { width, height } = footprint(shape, rotation)
     const snap = (v: number) => Math.round(v / FLOOR.grid) * FLOOR.grid
     const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max)
     return {
          x: clamp(snap(point.x), FLOOR.width - width),
          y: clamp(snap(point.y), FLOOR.height - height),
     }
}

/** Turn an item a quarter clockwise around its middle (then snap and keep it in the room). */
export function turn(at: Point, shape: SeatShape, rotation: SeatRotation): Placement {
     const before = footprint(shape, rotation)
     const next = nextRotation(rotation)
     const after = footprint(shape, next)
     const middle = { x: at.x + before.width / 2, y: at.y + before.height / 2 }
     return {
          ...placeOnFloor(
               { x: middle.x - after.width / 2, y: middle.y - after.height / 2 },
               shape,
               next,
          ),
          rotation: next,
     }
}

const overlaps = (a: Point & Size, b: Point & Size) =>
     a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

type Layable = { shape: SeatShape; position: Point | null; rotation?: SeatRotation }

/**
 * Every item's position: its saved one, or — never moved yet — the next free spot in rows from
 * the top-left (skipping spots taken by moved items). Keeps the input order.
 */
export function layoutSeats<T extends Layable>(items: readonly T[]): (T & { at: Point })[] {
     const size = (t: T) => footprint(t.shape, t.rotation ?? 0)
     const taken: (Point & Size)[] = items.flatMap((t) =>
          t.position ? [{ ...t.position, ...size(t) }] : [],
     )
     const cell = TILE_SIZE.long.width + GAP
     const row = TILE_SIZE.square.height + GAP
     const perRow = Math.max(1, Math.floor((FLOOR.width - MARGIN) / cell))
     let next = 0

     return items.map((t) => {
          if (t.position) return { ...t, at: t.position }
          const box = size(t)
          for (;;) {
               const spot = {
                    x: MARGIN + (next % perRow) * cell,
                    y: MARGIN + Math.floor(next / perRow) * row,
                    ...box,
               }
               next++
               // Past the bottom wall: stack in the last row rather than loop forever
               if (spot.y + box.height > FLOOR.height || !taken.some((r) => overlaps(r, spot))) {
                    const at = placeOnFloor(spot, t.shape, t.rotation ?? 0)
                    taken.push({ ...at, ...box })
                    return { ...t, at }
               }
          }
     })
}

/**
 * Something to sit on, drawn around an item facing 0°: its middle (relative to the item's
 * top-left), its turn in degrees, and what it is. A bench also has its length.
 */
export type SeatMark = Point & { rotation: number } & (
          { kind: 'chair' } | { kind: 'stool' } | { kind: 'bench'; length: number }
     )

/**
 * Where to draw the seats (for the item facing 0° — the canvas turns them with it):
 *   round / oval — chairs evenly around
 *   square — chairs on its four sides in turn · long — long sides first, then the ends
 *   booth — a sofa bench along each long side · bar — stools along the bottom side
 * Never more than fit.
 */
export function seatMarks(shape: SeatShape, seats: number): SeatMark[] {
     const { width: w, height: h } = TILE_SIZE[shape]
     const out = CHAIR.gap + CHAIR.height / 2
     const count = Math.min(Math.max(0, Math.floor(seats)), MAX_CHAIRS)
     if (count === 0) return []

     if (shape === 'booth') {
          const y = CHAIR.gap + BENCH.thickness / 2
          return [
               { kind: 'bench', x: w / 2, y: -y, rotation: 0, length: w },
               { kind: 'bench', x: w / 2, y: h + y, rotation: 0, length: w },
          ]
     }

     if (shape === 'bar') {
          const fit = Math.min(count, Math.floor(w / (STOOL.radius * 2 + 12)))
          return Array.from({ length: fit }, (_, k) => ({
               kind: 'stool' as const,
               x: (w * (k + 1)) / (fit + 1),
               y: h + CHAIR.gap + STOOL.radius,
               rotation: 0,
          }))
     }

     if (shape === 'round' || shape === 'oval') {
          const rx = w / 2
          const ry = h / 2
          return Array.from({ length: count }, (_, i) => {
               const angle = -90 + (360 / count) * i
               const rad = (angle * Math.PI) / 180
               return {
                    kind: 'chair' as const,
                    x: rx + Math.cos(rad) * (rx + out),
                    y: ry + Math.sin(rad) * (ry + out),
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
          Array.from({ length: perSide[side] }, (_, k): SeatMark => {
               const p = along(side, perSide[side], k)
               if (side === 'top') return { kind: 'chair', x: p, y: -out, rotation: 0 }
               if (side === 'bottom') return { kind: 'chair', x: p, y: h + out, rotation: 0 }
               if (side === 'left') return { kind: 'chair', x: -out, y: p, rotation: 90 }
               return { kind: 'chair', x: w + out, y: p, rotation: 90 }
          }),
     )
}
