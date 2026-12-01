import { describe, expect, it } from 'vitest'

import { FLOOR } from '../collections/tables/constants'
import { layoutTables, placeOnFloor, TILE_SIZE } from './geometry'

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

describe('layoutTables', () => {
     it('keeps saved positions and puts the others in rows', () => {
          const result = layoutTables([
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
          const result = layoutTables([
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
          for (const t of layoutTables(many)) {
               expect(t.at.x + TILE_SIZE.long.width).toBeLessThanOrEqual(FLOOR.width)
               expect(t.at.y + TILE_SIZE.long.height).toBeLessThanOrEqual(FLOOR.height)
          }
     })
})
