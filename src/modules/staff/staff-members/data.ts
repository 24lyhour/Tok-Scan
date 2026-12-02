import 'server-only'

import { redirect } from 'next/navigation'

import { limitsFor } from '@/modules/core'
import { getOrgContext } from '@/modules/tenancy'
import { ALL_DAY, shiftsFor, timeOf } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'

import { presenceOf } from '../logic/shift-time'
import { recordOf, settleBranch } from '../server/shifts'
import type { ShiftOption, StaffMemberRow } from '../types'

/**
 * The Staff page (Module 12 spec §6), owner only: the branch's team with who is working now,
 * the shifts they can be given, and the plan's staff seats (counted over the whole restaurant).
 * Shifts whose time ran out are closed first, so the presence is right. Staff on a device in
 * staff mode go to My shift; read as the owner (access rules apply), filtered by tenant.
 */
export async function loadStaffPage() {
     const { payload, user, organization, outlet, can, staffMode } = await getOrgContext()
     if (staffMode) redirect(APP_ROUTES.myShift)
     if (!can.manageStaff) redirect(APP_ROUTES.dashboard)
     const now = Date.now()
     await settleBranch(payload, outlet.id, now)

     const [members, open, seatsUsed] = await Promise.all([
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
     ])

     const openOf = new Map(open.docs.map((doc) => [relationId(doc.staff), doc]))
     const rows: StaffMemberRow[] = members.docs.map((doc) => {
          const shift = openOf.get(doc.id)
          const record = shift ? recordOf(shift) : null
          const active = doc.active !== false
          return {
               id: doc.id,
               name: doc.name,
               role: doc.role,
               shiftKey: doc.shiftKey ?? '',
               autoClock: doc.autoClock !== false,
               active,
               presence: presenceOf(active, record, now),
               openShift: shift && record ? { id: shift.id, since: record.clockIn } : null,
               lastActiveAt: doc.lastActiveAt ? Date.parse(doc.lastActiveAt) : null,
          }
     })

     const shifts: ShiftOption[] = shiftsFor(organization, outlet)
          .filter((s) => s.key !== ALL_DAY.key)
          .map((s) => ({
               key: s.key,
               name: s.name,
               from: timeOf(s.starts),
               to: timeOf(s.starts + s.minutes),
          }))

     return {
          rows,
          shifts,
          seats: { used: seatsUsed.totalDocs, max: limitsFor(organization)?.staff ?? null },
          branch: outlet.name,
     }
}
export type StaffPageView = Awaited<ReturnType<typeof loadStaffPage>>
