import { describe, expect, it } from 'vitest'

import {
     autoClockIn,
     breakMs,
     earlyMinutes,
     endOf,
     forgottenClockOut,
     hasRunOut,
     lateMinutes,
     presenceOf,
     type TimeRecord,
     workedMs,
} from './shift-time'

const H = 3600_000
const M = 60_000
const at = (time: string) => Date.parse(`2026-12-02T${time}:00+07:00`)
const morning = { from: at('06:00'), to: at('14:00') }

const manual = (more: Partial<TimeRecord> = {}): TimeRecord => ({
     mode: 'manual',
     clockIn: at('06:10'),
     clockOut: null,
     planned: morning,
     breaks: [],
     ...more,
})

describe('time worked', () => {
     it('clock in → now (or clock out), minus breaks; a running break counts until now', () => {
          const record = manual({ breaks: [{ start: at('09:00'), end: at('09:30') }] })
          expect(workedMs(record, at('10:10'))).toBe(4 * H - 30 * M)
          const onBreak = manual({ breaks: [{ start: at('10:00'), end: null }] })
          expect(breakMs(onBreak, at('10:20'))).toBe(20 * M)
          expect(workedMs(manual({ clockOut: at('14:10') }), at('20:00'))).toBe(8 * H)
     })

     it('an auto shift ends at its end by itself', () => {
          const auto = manual({ mode: 'auto', clockIn: morning.from })
          expect(endOf(auto, at('16:00'))).toBe(morning.to)
          expect(workedMs(auto, at('16:00'))).toBe(8 * H)
          expect(hasRunOut(auto, at('13:59'))).toBe(false)
          expect(hasRunOut(auto, at('14:00'))).toBe(true)
     })

     it('a forgotten manual shift runs out an hour after its planned end (else after 16 h)', () => {
          expect(hasRunOut(manual(), at('14:59'))).toBe(false)
          expect(hasRunOut(manual(), at('15:00'))).toBe(true)
          expect(forgottenClockOut(manual())).toBe(at('14:00'))
          const free = manual({ planned: null })
          expect(hasRunOut(free, at('06:10') + 15 * H)).toBe(false)
          expect(hasRunOut(free, at('06:10') + 16 * H)).toBe(true)
          expect(forgottenClockOut(free)).toBe(at('06:10') + 16 * H)
          expect(hasRunOut(manual({ clockOut: at('14:00') }), at('06:10') + 20 * H)).toBe(false)
     })

     it('late (manual only) and early leave', () => {
          expect(lateMinutes(manual())).toBe(10)
          expect(lateMinutes(manual({ mode: 'auto' }))).toBe(0)
          expect(earlyMinutes(manual({ clockOut: at('13:15') }))).toBe(45)
          expect(earlyMinutes(manual())).toBe(0)
     })
})

describe('auto clock-in', () => {
     it('from 30 min before the start until the end; the clock-in is the start', () => {
          expect(autoClockIn(morning, at('05:29'))).toBeNull()
          expect(autoClockIn(morning, at('05:30'))).toBe(morning.from)
          expect(autoClockIn(morning, at('11:00'))).toBe(morning.from)
          expect(autoClockIn(morning, at('14:00'))).toBeNull()
     })
})

describe('presenceOf', () => {
     it('inactive · on break · on shift · off shift', () => {
          expect(presenceOf(false, manual(), at('08:00'))).toBe('inactive')
          expect(presenceOf(true, null, at('08:00'))).toBe('offShift')
          expect(presenceOf(true, manual(), at('08:00'))).toBe('onShift')
          const onBreak = manual({ breaks: [{ start: at('07:00'), end: null }] })
          expect(presenceOf(true, onBreak, at('08:00'))).toBe('onBreak')
          expect(presenceOf(true, manual({ mode: 'auto' }), at('15:00'))).toBe('offShift')
     })
})
