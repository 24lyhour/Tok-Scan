import { describe, expect, it } from 'vitest'

import { COLORS } from '@/shared/config/colors'

import { toSeatItem } from './seat-item'

describe('toSeatItem', () => {
     const table = {
          id: 7,
          label: 'T07',
          shape: 'round' as const,
          seats: 4,
          position: { x: 100, y: 200 },
          rotation: 90 as const,
          status: 'awaiting' as const,
     }
     it('keeps the table and colours it by its status', () => {
          expect(toSeatItem(table)).toEqual({
               id: 7,
               label: 'T07',
               shape: 'round',
               seats: 4,
               position: { x: 100, y: 200 },
               rotation: 90,
               color: COLORS.warning,
          })
     })
     it('passes a caption (an open bill) through', () => {
          expect(toSeatItem({ ...table, caption: '$27.50' }).caption).toBe('$27.50')
     })
})
