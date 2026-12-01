import { describe, expect, it } from 'vitest'

import {
     FLOOR,
     footprint,
     layoutSeats,
     nextRotation,
     placeOnFloor,
     seatMarks,
     TILE_SIZE,
     turn,
} from './geometry'

describe('placeOnFloor', () => {
     it('snaps to the 20-unit grid', () => {
          expect(placeOnFloor({ x: 109, y: 251 }, 'square')).toEqual({ x: 100, y: 260 })
     })
     it('keeps the whole tile inside the room', () => {
          expect(placeOnFloor({ x: -50, y: 5000 }, 'long')).toEqual({
               x: 0,
               y: FLOOR.height - TILE_SIZE.long.height,
          })
          expect(placeOnFloor({ x: 5000, y: 0 }, 'long').x).toBe(FLOOR.width - TILE_SIZE.long.width)
     })
})

describe('layoutSeats', () => {
     it('keeps saved positions and puts the others in rows', () => {
          const result = layoutSeats([
               { id: 1, shape: 'square' as const, position: { x: 600, y: 400 } },
               { id: 2, shape: 'square' as const, position: null },
               { id: 3, shape: 'round' as const, position: null },
          ])
          expect(result.map((t) => t.at)).toEqual([
               { x: 600, y: 400 },
               { x: 40, y: 40 },
               { x: 260, y: 40 },
          ])
     })
     it('skips a spot a moved table already stands on', () => {
          const result = layoutSeats([
               { id: 1, shape: 'square' as const, position: { x: 40, y: 40 } },
               { id: 2, shape: 'square' as const, position: null },
          ])
          expect(result[1]?.at).toEqual({ x: 260, y: 40 })
     })
     it('never leaves the room, even with many tables', () => {
          const many = Array.from({ length: 200 }, (_, i) => ({
               id: i,
               shape: 'long' as const,
               position: null,
          }))
          for (const t of layoutSeats(many)) {
               expect(t.at.x + TILE_SIZE.long.width).toBeLessThanOrEqual(FLOOR.width)
               expect(t.at.y + TILE_SIZE.long.height).toBeLessThanOrEqual(FLOOR.height)
          }
     })
})

describe('seatMarks', () => {
     const sides = (shape: 'square' | 'long', seats: number) => {
          const { width, height } = TILE_SIZE[shape]
          const spots = seatMarks(shape, seats)
          return {
               top: spots.filter((s) => s.y < 0).length,
               bottom: spots.filter((s) => s.y > height).length,
               left: spots.filter((s) => s.x < 0).length,
               right: spots.filter((s) => s.x > width).length,
          }
     }
     it('a square table: one chair per side for 4 seats, two facing for 2', () => {
          expect(sides('square', 4)).toEqual({ top: 1, bottom: 1, left: 1, right: 1 })
          expect(sides('square', 2)).toEqual({ top: 1, bottom: 1, left: 0, right: 0 })
     })
     it('a long table: long sides first, then the ends', () => {
          expect(sides('long', 6)).toEqual({ top: 3, bottom: 3, left: 0, right: 0 })
          expect(sides('long', 10)).toEqual({ top: 4, bottom: 4, left: 1, right: 1 })
     })
     it('a round table: evenly around, never on the table', () => {
          const spots = seatMarks('round', 5)
          expect(spots).toHaveLength(5)
          const r = TILE_SIZE.round.width / 2
          for (const s of spots) expect(Math.hypot(s.x - r, s.y - r)).toBeGreaterThan(r)
     })
     it('never more chairs than fit, however many seats', () => {
          expect(seatMarks('square', 40).length).toBeLessThanOrEqual(12)
          expect(seatMarks('round', 0)).toEqual([])
     })
})

describe('new shapes', () => {
     it('booth: a sofa bench along each long side, whatever the seats', () => {
          const marks = seatMarks('booth', 4)
          expect(marks.map((m) => m.kind)).toEqual(['bench', 'bench'])
          expect(marks[0]?.y).toBeLessThan(0)
          expect(marks[1]?.y).toBeGreaterThan(TILE_SIZE.booth.height)
     })
     it('bar: stools along the bottom side only, never more than fit', () => {
          const marks = seatMarks('bar', 4)
          expect(marks).toHaveLength(4)
          for (const m of marks) {
               expect(m.kind).toBe('stool')
               expect(m.y).toBeGreaterThan(TILE_SIZE.bar.height)
          }
          expect(seatMarks('bar', 12).length).toBeLessThan(12)
     })
     it('oval: chairs evenly around, outside the table', () => {
          const marks = seatMarks('oval', 6)
          expect(marks).toHaveLength(6)
          const { width: w, height: h } = TILE_SIZE.oval
          for (const m of marks) {
               const inside = ((m.x - w / 2) / (w / 2)) ** 2 + ((m.y - h / 2) / (h / 2)) ** 2
               expect(inside).toBeGreaterThan(1)
          }
     })
})

describe('turning', () => {
     it('a quarter turn swaps width and height', () => {
          expect(footprint('long', 0)).toEqual({ width: 160, height: 100 })
          expect(footprint('long', 90)).toEqual({ width: 100, height: 160 })
          expect(footprint('long', 180)).toEqual({ width: 160, height: 100 })
     })
     it('turns clockwise, then back to 0°', () => {
          expect([0, 90, 180, 270].map((r) => nextRotation(r as 0 | 90 | 180 | 270))).toEqual([
               90, 180, 270, 0,
          ])
     })
     it('turns around its middle, on the grid', () => {
          // 160 × 100 at (100, 100): middle (180, 150) → 100 × 160 box around it
          expect(turn({ x: 100, y: 100 }, 'long', 0)).toEqual({ x: 140, y: 80, rotation: 90 })
     })
     it('a turned item still stays in the room', () => {
          const at = placeOnFloor({ x: 5000, y: 5000 }, 'bar', 90)
          expect(at.x + footprint('bar', 90).width).toBeLessThanOrEqual(FLOOR.width)
          expect(at.y + footprint('bar', 90).height).toBeLessThanOrEqual(FLOOR.height)
     })
})
