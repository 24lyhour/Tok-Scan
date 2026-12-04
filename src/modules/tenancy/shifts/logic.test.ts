import { describe, expect, it } from 'vitest'

import {
     activeShifts,
     addDays,
     ALL_DAY,
     businessDayBounds,
     businessDayStart,
     isReservedShiftName,
     placeInShift,
     shiftProblem,
     shiftsFor,
     shiftWindow,
     type ShiftSetting,
} from './logic'

const THREE: ShiftSetting[] = [
     { id: 'm', name: 'Morning', starts: '06:00', ends: '14:00', active: true },
     { id: 'a', name: 'Afternoon', starts: '14:00', ends: '22:00', active: true },
     { id: 'n', name: 'Night', starts: '22:00', ends: '06:00', active: true },
]
/** A moment in Phnom Penh time */
const at = (iso: string) => Date.parse(`${iso}+07:00`)

describe('activeShifts', () => {
     it('keeps the shifts switched on, in order, with their length (night crosses midnight)', () => {
          expect(activeShifts(THREE)).toEqual([
               { key: 'm', name: 'Morning', starts: 360, minutes: 480 },
               { key: 'a', name: 'Afternoon', starts: 840, minutes: 480 },
               { key: 'n', name: 'Night', starts: 1320, minutes: 480 },
          ])
     })

     it('leaves out shifts that are off, unnamed or without valid times', () => {
          expect(
               activeShifts([
                    { ...THREE[0], active: false },
                    { ...THREE[1], name: '  ' },
                    { ...THREE[2], starts: '25:00' },
               ]),
          ).toEqual([])
     })

     it('same start and end = a 24-hour shift', () => {
          expect(
               activeShifts([{ name: 'All day', starts: '05:00', ends: '05:00' }])[0]?.minutes,
          ).toBe(1440)
     })
})

describe('shiftProblem', () => {
     it('accepts back-to-back shifts and gaps', () => {
          expect(shiftProblem(THREE)).toBeNull()
          expect(
               shiftProblem([
                    { name: 'Lunch', starts: '10:00', ends: '14:00' },
                    { name: 'Dinner', starts: '17:00', ends: '23:00' },
               ]),
          ).toBeNull()
     })

     it('refuses overlapping shifts', () => {
          expect(
               shiftProblem([
                    { name: 'A', starts: '06:00', ends: '15:00' },
                    { name: 'B', starts: '14:00', ends: '22:00' },
               ]),
          ).toBe('shiftOverlap')
     })

     it('refuses shifts that run past the next day’s first one', () => {
          expect(
               shiftProblem([
                    { name: 'A', starts: '06:00', ends: '14:00' },
                    { name: 'B', starts: '14:00', ends: '08:00' },
               ]),
          ).toBe('shiftTooLong')
     })

     it('ignores shifts that are off', () => {
          expect(
               shiftProblem([
                    { name: 'A', starts: '06:00', ends: '15:00' },
                    { name: 'B', starts: '14:00', ends: '22:00', active: false },
               ]),
          ).toBeNull()
     })
})

describe('shiftsFor', () => {
     it('a branch uses the restaurant’s shifts, or its own', () => {
          const organization = { shifts: THREE }
          const own = [{ id: 'l', name: 'Lunch', starts: '10:00', ends: '15:00' }]
          expect(shiftsFor(organization, {}).map((s) => s.name)).toEqual([
               'Morning',
               'Afternoon',
               'Night',
          ])
          expect(
               shiftsFor(organization, { shiftMode: 'own', shifts: own }).map((s) => s.name),
          ).toEqual(['Lunch'])
     })

     it('no shift on (or a broken set) = All day', () => {
          expect(shiftsFor({}, {})).toEqual([ALL_DAY])
          expect(
               shiftsFor(
                    {
                         shifts: [
                              { name: 'A', starts: '06:00', ends: '15:00' },
                              { name: 'B', starts: '14:00', ends: '22:00' },
                         ],
                    },
                    {},
               ),
          ).toEqual([ALL_DAY])
     })
})

describe('placeInShift', () => {
     const shifts = activeShifts(THREE)

     it('puts an order in its shift and business day', () => {
          expect(placeInShift(at('2026-12-02T09:30:00'), shifts)).toEqual({
               businessDay: '2026-12-02',
               shift: { key: 'm', name: 'Morning' },
          })
          expect(placeInShift(at('2026-12-02T14:00:00'), shifts).shift?.key).toBe('a')
     })

     it('after midnight, the night shift still belongs to the day it started', () => {
          expect(placeInShift(at('2026-12-03T02:15:00'), shifts)).toEqual({
               businessDay: '2026-12-02',
               shift: { key: 'n', name: 'Night' },
          })
          expect(placeInShift(at('2026-12-03T06:00:00'), shifts)).toEqual({
               businessDay: '2026-12-03',
               shift: { key: 'm', name: 'Morning' },
          })
     })

     it('outside every shift: the business day, no shift', () => {
          const lunchDinner = activeShifts([
               { name: 'Lunch', starts: '10:00', ends: '14:00' },
               { name: 'Dinner', starts: '17:00', ends: '23:00' },
          ])
          expect(placeInShift(at('2026-12-02T15:30:00'), lunchDinner)).toEqual({
               businessDay: '2026-12-02',
               shift: null,
          })
          // 08:00 is before the first shift: still yesterday's business day
          expect(placeInShift(at('2026-12-02T08:00:00'), lunchDinner).businessDay).toBe(
               '2026-12-01',
          )
     })

     it('All day = the calendar day in Phnom Penh, whatever the server’s time zone', () => {
          // 23:30 UTC on 1 Dec = 06:30 on 2 Dec in Phnom Penh
          expect(placeInShift(Date.parse('2026-12-01T23:30:00Z'), [ALL_DAY])).toEqual({
               businessDay: '2026-12-02',
               shift: { key: 'all-day', name: '' },
          })
     })
})

describe('businessDayBounds / addDays', () => {
     it('a business day runs 24 h from the first shift’s start', () => {
          expect(businessDayBounds('2026-12-02', activeShifts(THREE))).toEqual({
               from: at('2026-12-02T06:00:00'),
               to: at('2026-12-03T06:00:00'),
          })
     })

     it('the running business day started at today’s first shift, or yesterday’s before it', () => {
          const shifts = activeShifts(THREE)
          expect(businessDayStart(at('2026-12-04T10:39:00'), shifts)).toBe(
               at('2026-12-04T06:00:00'),
          )
          // 02:00 is still the night shift of the 3rd
          expect(businessDayStart(at('2026-12-04T02:00:00'), shifts)).toBe(
               at('2026-12-03T06:00:00'),
          )
          // All day: Phnom Penh midnight
          expect(businessDayStart(at('2026-12-04T00:30:00'), [ALL_DAY])).toBe(
               at('2026-12-04T00:00:00'),
          )
     })

     it('moves days across months', () => {
          expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
          expect(addDays('2026-12-01', -1)).toBe('2026-11-30')
     })
})

describe('isReservedShiftName', () => {
     it('keeps the reports’ own names, as tokens or as labels in any language', () => {
          for (const name of [
               'all-day',
               ' All Day ',
               'outside',
               'Outside shifts',
               '全天',
               'ក្រៅវេន',
          ])
               expect(isReservedShiftName(name), name).toBe(true)
          for (const name of ['Morning', 'Outsider', 'Day'])
               expect(isReservedShiftName(name)).toBe(false)
     })
})

describe('shiftWindow', () => {
     const shifts = activeShifts([
          { name: 'Morning', starts: '06:00', ends: '14:00' },
          { name: 'Night', starts: '22:00', ends: '06:00' },
     ])
     it('a shift on its business day; a night shift ends the next morning', () => {
          expect(shiftWindow('2026-12-02', shifts[0]!, shifts)).toEqual({
               from: Date.parse('2026-12-02T06:00:00+07:00'),
               to: Date.parse('2026-12-02T14:00:00+07:00'),
          })
          expect(shiftWindow('2026-12-02', shifts[1]!, shifts)).toEqual({
               from: Date.parse('2026-12-02T22:00:00+07:00'),
               to: Date.parse('2026-12-03T06:00:00+07:00'),
          })
     })
})
