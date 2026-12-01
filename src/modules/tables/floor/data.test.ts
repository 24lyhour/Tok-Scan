import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import type { FloorTable } from '../types'
import { floorOf } from './data'

const table = (id: number, zone: string): FloorTable => ({
     id,
     label: `T0${id}`,
     number: id,
     zone,
     seats: 4,
     shape: 'square',
     position: null,
     rotation: 0,
     status: 'available',
     qrUrl: '',
     menu: null,
})

describe('floorOf', () => {
     const tables = [table(1, 'Indoor'), table(2, 'Terrace'), table(3, 'Indoor')]
     it('zones in table order with counts; the first zone by default', () => {
          expect(floorOf(tables, undefined)).toMatchObject({
               zones: [
                    { name: 'Indoor', tables: 2 },
                    { name: 'Terrace', tables: 1 },
               ],
               zone: 'Indoor',
          })
     })
     it('the chosen zone shows only its tables; an unknown zone falls back to the first', () => {
          expect(floorOf(tables, 'Terrace').tables.map((t) => t.id)).toEqual([2])
          expect(floorOf(tables, 'Nope').zone).toBe('Indoor')
     })
})
