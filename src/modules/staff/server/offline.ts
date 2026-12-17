import 'server-only'

import type { Payload } from 'payload'

import type { Organization, Outlet } from '@/payload-types'

import { MAX_BREAKS } from '../collections/staff-shifts/constants'
import { hasRunOut, runningBreak } from '../logic/shift-time'
import { clockIn, closeShift, openShiftOf, recordOf, setBreak } from './shifts'

/**
 * My shift with no internet (decided 2026-12-17, billing's offline POS): the shift as the POS saw
 * it last, saved on the device — and, once the internet is back, each clock in, break and clock
 * out made offline, at the time it was made. Only for the staff member signed in on that device
 * (billing checks it); their PIN is never kept on the device.
 */

/** Their shift now: on it since when, on a break, how many breaks taken (read only) */
export type ShiftNow = {
     onShift: boolean
     since: string | null
     onBreak: boolean
     breakSince: string | null
     breaks: number
     maxBreaks: number
}

/** Where their shift is now, without closing anything (the POS saves it for offline use) */
export async function shiftNow(payload: Payload, staffId: number, now: number): Promise<ShiftNow> {
     const { docs } = await payload.find({
          collection: 'staff-shifts',
          where: { staff: { equals: staffId }, status: { equals: 'open' } },
          sort: '-clockIn',
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const doc = docs[0]
     const record = doc ? recordOf(doc) : null
     if (!doc || !record || hasRunOut(record, now)) {
          return {
               onShift: false,
               since: null,
               onBreak: false,
               breakSince: null,
               breaks: 0,
               maxBreaks: MAX_BREAKS,
          }
     }
     const running = runningBreak(record)
     return {
          onShift: true,
          since: doc.clockIn,
          onBreak: Boolean(running),
          breakSince: running ? new Date(running.start).toISOString() : null,
          breaks: record.breaks.length,
          maxBreaks: MAX_BREAKS,
     }
}

/** One step made on My shift with no internet */
export type OfflineShiftStep =
     | { kind: 'clockIn'; at: number }
     | { kind: 'break'; on: boolean; at: number }
     | { kind: 'clockOut'; at: number }

/**
 * Saves one offline step at its time. Done already (sent before, or done on another device:
 * already on shift, on a break …) counts as done — a step is never applied twice. The cash drawer
 * is billing's: opened before a clock in, counted and closed before a clock out, by the caller.
 */
export async function applyOfflineShiftStep(
     payload: Payload,
     branch: { organization: Organization; outlet: Outlet },
     staffId: number,
     step: OfflineShiftStep,
): Promise<'done' | 'failed'> {
     if (step.kind === 'clockIn') {
          const member = await payload.findByID({
               collection: 'staff-members',
               id: staffId,
               depth: 0,
               overrideAccess: true,
          })
          const error = await clockIn(payload, branch, member, step.at)
          return error === null || error === 'alreadyOnShift' ? 'done' : 'failed'
     }
     if (step.kind === 'break') {
          const error = await setBreak(payload, staffId, step.on, step.at)
          // Already so, off shift, or no break left: nothing to save
          return error === 'generic' ? 'failed' : 'done'
     }
     const open = await openShiftOf(payload, staffId, step.at)
     if (open) await closeShift(payload, open, 'staff', step.at)
     return 'done'
}
