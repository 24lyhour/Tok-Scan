import 'server-only'

import { redirect } from 'next/navigation'

import { getOrgContext } from '@/modules/tenancy'
import { shiftsFor, timeOf } from '@/modules/tenancy/rules'
import type { StaffShift } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'

import type { MoneyTaken } from '../logic/money-taken'
import { asShiftReport, type ShiftReport, type ShiftSales } from '../logic/shift-sales'
import {
     breakMs,
     earlyMinutes,
     endOf,
     lateMinutes,
     runningBreak,
     type TimeRecord,
     workedMs,
} from '../logic/shift-time'
import {
     assignedShift,
     openAutoShift,
     openShiftOf,
     plannedNow,
     recordOf,
     moneyIn,
     salesIn,
} from '../server/shifts'

/** A closed shift with its saved report (My shift → My last shifts) */
export type PastShift = {
     id: number
     businessDay: string
     shiftName: string
     clockIn: number
     clockOut: number | null
     report: ShiftReport | null
     closedBy: StaffShift['closedBy']
}

const pastShift = (doc: StaffShift): PastShift => ({
     id: doc.id,
     businessDay: doc.businessDay,
     shiftName: doc.shift?.name ?? '',
     clockIn: Date.parse(doc.clockIn),
     clockOut: doc.clockOut ? Date.parse(doc.clockOut) : null,
     report: asShiftReport(doc.report),
     closedBy: doc.closedBy,
})

/**
 * My shift (Module 12 spec §6): the staff member signed in on this device, their shift now (an
 * Auto one opens here too), its time and their own sales, and their last closed shifts. The owner
 * (not a staff member) is sent to Staff; a device with nobody signed in to the PIN pad.
 */
export async function loadMyShift() {
     const { payload, organization, outlet, member, staffMode } = await getOrgContext()
     if (!staffMode) redirect(APP_ROUTES.staff)
     if (!member) redirect(APP_ROUTES.staffSignIn)
     const now = Date.now()

     const doc = await payload.findByID({
          collection: 'staff-members',
          id: member.id,
          depth: 0,
          overrideAccess: true,
     })
     await openAutoShift(payload, { organization, outlet }, doc, now)
     const open = await openShiftOf(payload, member.id, now)

     const shifts = shiftsFor(organization, outlet)
     const assigned = assignedShift(doc, shifts)
     const plan = plannedNow(doc, shifts, now)

     let current: {
          record: TimeRecord
          shiftName: string
          onBreakSince: number | null
          workedMinutes: number
          breakMinutes: number
          lateMinutes: number
          earlyMinutes: number
          sales: ShiftSales
          money: MoneyTaken
     } | null = null
     if (open) {
          const record = recordOf(open)
          const window = { from: record.clockIn, to: endOf(record, now) }
          const [sales, money] = await Promise.all([
               salesIn(payload, outlet.id, member.id, window),
               moneyIn(payload, outlet.id, member.id, window),
          ])
          current = {
               record,
               shiftName: open.shift?.name ?? '',
               onBreakSince: runningBreak(record)?.start ?? null,
               workedMinutes: Math.round(workedMs(record, now) / 60_000),
               breakMinutes: Math.round(breakMs(record, now) / 60_000),
               lateMinutes: lateMinutes(record),
               earlyMinutes: earlyMinutes(record),
               sales,
               money,
          }
     }

     const { docs: closed } = await payload.find({
          collection: 'staff-shifts',
          where: { staff: { equals: member.id }, status: { equals: 'closed' } },
          sort: '-clockIn',
          limit: 5,
          depth: 0,
          overrideAccess: true,
     })

     return {
          member: {
               id: doc.id,
               name: doc.name,
               role: doc.role,
               autoClock: doc.autoClock !== false,
          },
          organization: { name: organization.name },
          outlet: { name: outlet.name },
          /** "Morning 06:00–14:00", or null (no fixed shift) */
          assigned: assigned
               ? {
                      name: assigned.name,
                      from: timeOf(assigned.starts),
                      to: timeOf(assigned.starts + assigned.minutes),
                 }
               : null,
          /** Their shift's window around now (Auto opens it from 30 min before) */
          plan: plan ? { from: plan.window.from, to: plan.window.to } : null,
          current,
          history: closed.map(pastShift),
          now,
     }
}
export type MyShiftView = Awaited<ReturnType<typeof loadMyShift>>
