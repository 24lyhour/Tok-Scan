import { describe, expect, it } from 'vitest'

import { canCloseVisit, isEarlierVisit, isSettled, isStaleVisit, lastActivity } from './visits'

const HOUR = 3600_000
const t = new Date('2026-12-01T10:00:00Z').getTime()

describe('visits', () => {
     it('a table can close only when nothing is waiting, cooking or ready', () => {
          expect(canCloseVisit([])).toBe(true)
          expect(canCloseVisit(['served', 'cancelled', 'completed'])).toBe(true)
          for (const busy of ['pending', 'confirmed', 'preparing', 'ready'] as const) {
               expect(canCloseVisit(['served', busy])).toBe(false)
          }
     })
     it('Close table by hand only at $0: nothing in progress, nothing served left to pay', () => {
          expect(isSettled([])).toBe(true)
          expect(isSettled(['cancelled', 'completed'])).toBe(true)
          expect(isSettled(['served', 'cancelled'])).toBe(false)
          expect(isSettled(['pending'])).toBe(false)
     })
     it('the last sign of life is the latest order change (or the start)', () => {
          expect(
               lastActivity('2026-12-01T10:00:00Z', [
                    '2026-12-01T10:30:00Z',
                    '2026-12-01T10:05:00Z',
               ]),
          ).toBe(new Date('2026-12-01T10:30:00Z').getTime())
          expect(lastActivity('2026-12-01T10:00:00Z', [])).toBe(t)
     })
     it('an abandoned visit is over after 4 hours with nothing happening', () => {
          const visit = {
               status: 'open' as const,
               statuses: ['served' as const],
               lastActivityAt: t,
          }
          expect(isStaleVisit(visit, t + 3 * HOUR)).toBe(false)
          expect(isStaleVisit(visit, t + 4 * HOUR)).toBe(true)
          expect(isStaleVisit({ ...visit, statuses: [] }, t + 5 * HOUR)).toBe(true)
     })
     it('never over by itself while an order is in progress or the bill was asked for', () => {
          const old = t + 10 * HOUR
          for (const busy of ['pending', 'confirmed', 'preparing', 'ready'] as const) {
               expect(
                    isStaleVisit(
                         { status: 'open', statuses: ['served', busy], lastActivityAt: t },
                         old,
                    ),
               ).toBe(false)
          }
          expect(
               isStaleVisit(
                    { status: 'awaiting_payment', statuses: ['served'], lastActivityAt: t },
                    old,
               ),
          ).toBe(false)
     })
})

describe('isEarlierVisit', () => {
     const dayStart = Date.parse('2026-12-04T00:00:00Z')
     it('is earlier when it started before today and nothing was ordered since', () => {
          expect(isEarlierVisit('2026-12-03T10:00:00Z', ['2026-12-03T10:05:00Z'], dayStart)).toBe(
               true,
          )
     })
     it('is today’s once an order was placed today', () => {
          expect(
               isEarlierVisit(
                    '2026-12-03T23:00:00Z',
                    ['2026-12-03T23:05:00Z', '2026-12-04T00:30:00Z'],
                    dayStart,
               ),
          ).toBe(false)
     })
     it('is today’s when it started today', () => {
          expect(isEarlierVisit('2026-12-04T08:00:00Z', [], dayStart)).toBe(false)
     })
})
