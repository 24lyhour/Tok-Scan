import 'server-only'

import { redirect } from 'next/navigation'

import { getOrgContext } from '@/modules/tenancy'
import { drawerCurrenciesOf, shiftsFor, timeOf } from '@/modules/tenancy/rules'
import type { StaffShift } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'
import { alertTarget, telegramBot } from '@/shared/lib/telegram'

import type { MoneyTaken, TakenRow } from '../logic/money-taken'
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
     salesIn,
     settleBranchSafely,
     takenIn,
} from '../server/shifts'
import { unpaidBillsAt } from '../server/unpaid'

/** A closed shift with its saved report (My shift → My last shifts) */
export type PastShift = {
     id: number
     businessDay: string
     shiftName: string
     clockIn: number
     clockOut: number | null
     report: ShiftReport | null
     closedBy: StaffShift['closedBy']
     /** What they took in it, each payment and refund (newest first) */
     transactions: TakenRow[]
}

const pastShift = (doc: StaffShift, transactions: TakenRow[]): PastShift => ({
     id: doc.id,
     businessDay: doc.businessDay,
     shiftName: doc.shift?.name ?? '',
     clockIn: Date.parse(doc.clockIn),
     clockOut: doc.clockOut ? Date.parse(doc.clockOut) : null,
     report: asShiftReport(doc.report),
     closedBy: doc.closedBy,
     transactions,
})

/**
 * My shift (Module 12 spec §6): the staff member signed in on this device, their shift now (an
 * Auto one opens here too), its time and their own sales, and their last closed shifts. The owner
 * (not a staff member) is sent to Staff; a device with nobody signed in to the PIN pad.
 */
export async function loadMyShift() {
     const { payload, organization, outlet, member, staffMode, can } = await getOrgContext()
     if (!staffMode) redirect(APP_ROUTES.staff)
     if (!member) redirect(APP_ROUTES.staffSignIn)
     const now = Date.now()

     const doc = await payload.findByID({
          collection: 'staff-members',
          id: member.id,
          depth: 0,
          overrideAccess: true,
     })
     // Forgotten shifts at the branch close first (so a drawer left open shows for handover)
     await settleBranchSafely(payload, outlet.id, now)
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
          transactions: TakenRow[]
     } | null = null
     if (open) {
          const record = recordOf(open)
          const window = { from: record.clockIn, to: endOf(record, now) }
          const [sales, { money, rows }] = await Promise.all([
               salesIn(payload, outlet.id, member.id, window),
               takenIn(payload, outlet.id, member.id, window),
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
               transactions: rows,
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

     /** The cash the last shift left in the branch's drawer (billing loaded here: it imports staff) */
     const carryOver = async () => {
          const { findCarryOver } = await import('@/modules/billing')
          const last = await findCarryOver(
               payload,
               { organizationId: organization.id, outletId: outlet.id },
               { overrideAccess: true },
          )
          return last
               ? {
                      id: last.id,
                      by: last.closedBy ?? last.openedBy,
                      left: { usd: last.leftUsd ?? 0, khr: last.leftKhr ?? 0 },
                 }
               : null
     }

     /**
      * Drawers someone left open at the branch (decided 2026-12-15): Clock in offers to count one and
      * go on with it, so the same cash is never in two drawers. What each should hold.
      */
     const othersOpen = async () => {
          const { docs } = await payload.find({
               collection: 'cash-drawers',
               where: {
                    tenant: { equals: organization.id },
                    outlet: { equals: outlet.id },
                    status: { equals: 'open' },
               },
               sort: 'openedAt',
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
          // Someone still on shift keeps their drawer; the owner's is the owner's to close
          const holders = [...new Set(docs.flatMap((d) => relationId(d.openedStaff) ?? []))].filter(
               (id) => id !== member.id,
          )
          const working = holders.length
               ? (
                      await payload.find({
                           collection: 'staff-shifts',
                           where: { staff: { in: holders }, status: { equals: 'open' } },
                           select: { staff: true },
                           pagination: false,
                           depth: 0,
                           overrideAccess: true,
                      })
                 ).docs.map((s) => relationId(s.staff))
               : []
          const others = docs.filter((d) => {
               const holder = relationId(d.openedStaff)
               return holder !== null && holder !== member.id && !working.includes(holder)
          })
          if (!others.length) return []
          const { loadDrawerActivity } = await import('@/modules/billing')
          const scope = { organizationId: organization.id, outletId: outlet.id }
          return Promise.all(
               others.map(async (d) => {
                    const { totals } = await loadDrawerActivity(payload, scope, d, {
                         overrideAccess: true,
                    })
                    return {
                         id: d.id,
                         by: d.openedBy,
                         expected: { usd: totals.expected, khr: totals.khr.expected },
                    }
               }),
          )
     }

     // Their own cash drawer still open (a drawer per cashier): count and close it before leaving
     const drawerOpen =
          (
               await payload.count({
                    collection: 'cash-drawers',
                    where: {
                         tenant: { equals: organization.id },
                         outlet: { equals: outlet.id },
                         status: { equals: 'open' },
                         openedStaff: { equals: member.id },
                    },
                    overrideAccess: true,
               })
          ).totalDocs > 0

     // Bills still to pay at the branch: a warning at Clock out, never a block
     const unpaidBills = can.processPayments
          ? await unpaidBillsAt(payload, { organizationId: organization.id, outletId: outlet.id })
          : 0

     return {
          drawerOpen,
          /** Bills not paid yet at the branch (staff who take cash; 0 for the others) */
          unpaidBills,
          /** Takes cash (cashier, manager, admin): a cash drawer of their own */
          takesCash: can.processPayments,
          /**
           * Clock in opens their drawer too (decided 2026-12-15): what the last shift left, if any;
           * null: no drawer step (they take no cash, or theirs is open)
           */
          drawerStart:
               can.processPayments && !drawerOpen
                    ? {
                           carry: await carryOver(),
                           open: await othersOpen(),
                           currencies: drawerCurrenciesOf(outlet),
                      }
                    : null,
          /** "Send today's sales to Telegram": staff who take payments, once a group gets the daily summary */
          canSendSummary:
               can.processPayments &&
               !!telegramBot() &&
               !!alertTarget(organization.telegram, 'daily'),
          member: {
               id: doc.id,
               name: doc.name,
               role: doc.role,
               // Staff who take cash clock in themselves (with their drawer, decided 2026-12-15)
               autoClock: doc.autoClock !== false && !can.processPayments,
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
          // Each past shift with what they took in it (for its report card and print)
          history: await Promise.all(
               closed.map(async (doc) => {
                    const from = Date.parse(doc.clockIn)
                    const to = doc.clockOut ? Date.parse(doc.clockOut) : now
                    const { rows } = await takenIn(payload, outlet.id, member.id, { from, to })
                    return pastShift(doc, rows)
               }),
          ),
          now,
     }
}
export type MyShiftView = Awaited<ReturnType<typeof loadMyShift>>
