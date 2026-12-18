import 'server-only'

import { redirect } from 'next/navigation'

import { limitsNow } from '@/modules/core/payload'
import { getOrgContext } from '@/modules/tenancy'
import { ALL_DAY, shiftsFor, timeOf } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'

import { presenceOf } from '../logic/shift-time'
import { recordOf, settleBranch } from '../server/shifts'
import { loadSignIns } from '../server/sign-ins'
import type { BranchOption, ShiftOption, StaffDeviceRow, StaffMemberRow } from '../types'

const DEVICE_DAYS_MS = 30 * 24 * 3600_000
/** "Active now": used in the last 10 minutes (it writes "last active" every 5) */
const ACTIVE_MS = 10 * 60_000
/** A PIN sign-in lasts 12 h */
const STAFF_MS = 12 * 3600_000
/** Each person's latest sign-in, if within this long */
const SIGN_IN_DAYS_MS = 14 * 24 * 3600_000

/**
 * The Staff page (Module 12 spec §6), owner only: the restaurant's team — every branch, each
 * person with their branch (decided 2026-12-04) — who is working now, each branch's shifts, and the
 * plan's staff seats (counted over the whole restaurant).
 * Shifts whose time ran out are closed first, so the presence is right. Staff on a device in
 * staff mode go to My shift; read as the owner (access rules apply), filtered by tenant.
 */
export async function loadStaffPage() {
     const { payload, user, organization, outlet, can, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     if (!can.manageStaff) redirect(APP_ROUTES.dashboard)
     const now = Date.now()
     const outlets = await payload.find({
          collection: 'outlets',
          where: { tenant: { equals: organization.id } },
          sort: 'createdAt',
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     for (const o of outlets.docs) await settleBranch(payload, o.id, now)

     const [plan, members, open, seatsUsed, deviceDocs, signIns] = await Promise.all([
          limitsNow(payload, organization),
          // Only the outlet the owner is working in (decided 2026-12-15): the staff who can sign in
          // on its devices — another outlet's staff are on its own Staff page
          payload.find({
               collection: 'staff-members',
               where: { tenant: { equals: organization.id }, outlet: { equals: outlet.id } },
               sort: 'name',
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          }),
          payload.find({
               collection: 'staff-shifts',
               where: {
                    tenant: { equals: organization.id },
                    outlet: { equals: outlet.id },
                    status: { equals: 'open' },
               },
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          }),
          payload.count({
               collection: 'staff-members',
               where: { tenant: { equals: organization.id }, active: { not_equals: false } },
               user,
               overrideAccess: false,
          }),
          // Staff devices still working: not ended, started in the last 30 days (a pass's life)
          payload.find({
               collection: 'staff-devices',
               where: {
                    tenant: { equals: organization.id },
                    outlet: { equals: outlet.id },
                    endedAt: { exists: false },
                    startedAt: { greater_than: new Date(now - DEVICE_DAYS_MS).toISOString() },
               },
               sort: '-lastSeenAt',
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          }),
          loadSignIns(payload, { organizationId: organization.id, since: now - SIGN_IN_DAYS_MS }),
     ])
     // Newest first: each person's first one is their latest
     const latestSignIn = new Map<number, (typeof signIns)[number]>()
     for (const entry of signIns) {
          if (!latestSignIn.has(entry.staffId)) latestSignIn.set(entry.staffId, entry)
     }
     const devices: StaffDeviceRow[] = deviceDocs.docs.map((d) => {
          const seen = d.lastSeenAt ? Date.parse(d.lastSeenAt) : null
          const staffAt = d.staffAt ? Date.parse(d.staffAt) : null
          return {
               id: d.id,
               label: d.label,
               outletId: relationId(d.outlet) ?? outlet.id,
               startedByName: d.startedByName ?? '',
               startedAt: Date.parse(d.startedAt),
               lastSeenAt: seen,
               activeNow: seen !== null && now - seen < ACTIVE_MS,
               staffNow: d.staffName && staffAt && now - staffAt < STAFF_MS ? d.staffName : null,
          }
     })

     const openOf = new Map(open.docs.map((doc) => [relationId(doc.staff), doc]))
     // Whose cash drawer is still open (a drawer per cashier)
     const drawers = open.docs.length
          ? await payload.find({
                 collection: 'cash-drawers',
                 where: {
                      tenant: { equals: organization.id },
                      outlet: { equals: outlet.id },
                      status: { equals: 'open' },
                 },
                 pagination: false,
                 depth: 0,
                 user,
                 overrideAccess: false,
            })
          : null
     const drawerOpenOf = new Set(drawers?.docs.map((d) => relationId(d.openedStaff)))
     const rows: StaffMemberRow[] = members.docs.map((doc) => {
          const shift = openOf.get(doc.id)
          const record = shift ? recordOf(shift) : null
          const active = doc.active !== false
          return {
               id: doc.id,
               name: doc.name,
               role: doc.role,
               outletId: relationId(doc.outlet) ?? outlet.id,
               shiftKey: doc.shiftKey ?? '',
               autoClock: doc.autoClock !== false,
               active,
               presence: presenceOf(active, record, now),
               openShift:
                    shift && record
                         ? {
                                id: shift.id,
                                since: record.clockIn,
                                drawerOpen: drawerOpenOf.has(doc.id),
                           }
                         : null,
               lastActiveAt: doc.lastActiveAt ? Date.parse(doc.lastActiveAt) : null,
               signIn: latestSignIn.get(doc.id) ?? null,
          }
     })

     const shiftsOf = (o: (typeof outlets.docs)[number]): ShiftOption[] =>
          shiftsFor(organization, o)
               .filter((s) => s.key !== ALL_DAY.key)
               .map((s) => ({
                    key: s.key,
                    name: s.name,
                    from: timeOf(s.starts),
                    to: timeOf(s.starts + s.minutes),
               }))
     const branches: BranchOption[] = outlets.docs.map((o) => ({
          id: o.id,
          name: o.name,
          shifts: shiftsOf(o),
     }))

     return {
          rows,
          devices,
          branches,
          /** The branch the owner is working in: a new staff member's branch by default */
          currentBranch: outlet.id,
          /** Plan seats; `booked`: a smaller plan booked for the next period sets the max already */
          seats: {
               used: seatsUsed.totalDocs,
               max: plan.limits?.staff ?? null,
               booked: plan.booked ? { plan: plan.booked.plan, from: plan.booked.from } : null,
          },
          branch: outlet.name,
     }
}
export type StaffPageView = Awaited<ReturnType<typeof loadStaffPage>>
