import 'server-only'

import type { Payload } from 'payload'

import type { User } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import type { StaffRole } from '../collections/staff-members/constants'
import type { ShiftCloser } from '../collections/staff-shifts/constants'
import { asShiftReport, type ShiftReport } from '../logic/shift-sales'
import { settleBranch } from './shifts'

/** One staff shift of a period, for Sales Reports → By staff and the "Staff shifts" sheet */
export type StaffShiftRow = {
     id: number
     outletId: number
     businessDay: string
     staff: { name: string; role: StaffRole | null }
     shift: { key: string; name: string }
     clockIn: number
     clockOut: number | null
     /** null while open */
     closedBy: ShiftCloser | null
     report: ShiftReport | null
}

/**
 * Every staff shift of these branches whose business day is in [from, to], oldest first. Shifts
 * whose time ran out are closed first (their report saved). Read as the signed-in owner (access
 * rules apply) — or, `user` null, as tok-scan itself (the daily Telegram summary) — filtered by
 * tenant (Module 14 §5.2).
 */
export async function loadStaffShifts(
     payload: Payload,
     user: User | null,
     input: { organizationId: number; outletIds: number[]; from: string; to: string },
): Promise<StaffShiftRow[]> {
     if (input.outletIds.length === 0) return []
     const now = Date.now()
     const readAs = user
          ? { user, overrideAccess: false as const }
          : { overrideAccess: true as const }
     await Promise.all(input.outletIds.map((id) => settleBranch(payload, id, now)))
     const { docs } = await payload.find({
          collection: 'staff-shifts',
          where: {
               tenant: { equals: input.organizationId },
               outlet: { in: input.outletIds },
               businessDay: { greater_than_equal: input.from, less_than_equal: input.to },
          },
          sort: 'clockIn',
          pagination: false,
          depth: 0,
          ...readAs,
     })
     const staffIds = [...new Set(docs.flatMap((d) => relationId(d.staff) ?? []))]
     const members = staffIds.length
          ? await payload.find({
                 collection: 'staff-members',
                 where: { tenant: { equals: input.organizationId }, id: { in: staffIds } },
                 select: { name: true, role: true },
                 pagination: false,
                 depth: 0,
                 ...readAs,
            })
          : { docs: [] }
     const memberOf = new Map(members.docs.map((s) => [s.id, s]))
     return docs.map((d) => {
          const member = memberOf.get(relationId(d.staff) ?? 0)
          return {
               id: d.id,
               outletId: relationId(d.outlet) ?? 0,
               businessDay: d.businessDay,
               staff: { name: member?.name ?? '', role: member?.role ?? null },
               shift: { key: d.shift?.key ?? '', name: d.shift?.name ?? '' },
               clockIn: Date.parse(d.clockIn),
               clockOut: d.clockOut ? Date.parse(d.clockOut) : null,
               closedBy: d.status === 'closed' ? (d.closedBy ?? 'auto') : null,
               report: d.status === 'closed' ? asShiftReport(d.report) : null,
          }
     })
}
