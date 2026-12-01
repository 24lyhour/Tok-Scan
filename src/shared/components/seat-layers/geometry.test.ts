import { describe, expect, it } from 'vitest'

import { chairSpots, FLOOR, layoutSeats, placeOnFloor, TILE_SIZE } from './geometry'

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

describe('chairSpots', () => {
     const sides = (shape: 'square' | 'long', seats: number) => {
          const { width, height } = TILE_SIZE[shape]
          const spots = chairSpots(shape, seats)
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
          const spots = chairSpots('round', 5)
          expect(spots).toHaveLength(5)
          const r = TILE_SIZE.round.width / 2
          for (const s of spots) expect(Math.hypot(s.x - r, s.y - r)).toBeGreaterThan(r)
     })
     it('never more chairs than fit, however many seats', () => {
          expect(chairSpots('square', 40).length).toBeLessThanOrEqual(12)
          expect(chairSpots('round', 0)).toEqual([])
     })
})
