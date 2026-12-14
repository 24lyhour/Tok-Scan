'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { ALL_DAY, shiftsFor } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'
import { formValues } from '@/shared/lib/validation'

import { staffErrorFrom } from '../../server/errors'
import { pinDigest } from '../../server/pin'
import { closeShift } from '../../server/shifts'
import { loadSignIns } from '../../server/sign-ins'
import { asShiftReport } from '../../logic/shift-sales'
import type { ShiftEntry, SignInEntry } from '../../types'
import { type StaffFormState, type StaffResult, validate } from '../../validation/errors'
import { type StaffMemberField, staffMemberSchema } from '../../validation/staff-member.schema'

/**
 * Staff page actions — the owner only, from their own browser (never a device in staff mode), and
 * only staff of their own restaurant (any of its branches). Writes run as the owner (access rules + the
 * collection's hooks: same restaurant, plan seats).
 */
async function owner() {
     const ctx = await getWritableOrgContext()
     return !ctx.staffMode && ctx.can.manageStaff ? ctx : null
}

const idSchema = z.number().int().positive()

const saved = (): StaffResult => {
     revalidatePath(APP_ROUTES.staff)
     return { ok: true }
}

/**
 * Add or edit a staff member: name, role, branch, work shift (one of that branch's), Auto
 * clock-in, PIN (stored as a digest of branch + PIN). Moved to another branch: a new PIN is
 * needed (a PIN works in one branch), and an open shift at the old branch closes now.
 */
export async function saveStaffMember(
     _prev: StaffFormState<StaffMemberField>,
     formData: FormData,
): Promise<StaffFormState<StaffMemberField>> {
     const ctx = await owner()
     if (!ctx) return { status: 'error', formError: 'generic' }
     const { payload, user, organization } = ctx

     const result = validate(staffMemberSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { id, name, role, outletId, shiftKey, autoClock, pin } = result.data
     // The branch: one of this restaurant's
     const { docs: branches } = await payload.find({
          collection: 'outlets',
          where: { id: { equals: outletId }, tenant: { equals: organization.id } },
          limit: 1,
          depth: 0,
          user,
          overrideAccess: false,
     })
     const outlet = branches[0]
     if (!outlet) return { status: 'error', fieldErrors: { outletId: 'branchInvalid' } }
     // Editing: where they work now (a move needs a new PIN)
     const current = id
          ? (
                 await payload.find({
                      collection: 'staff-members',
                      where: { id: { equals: id }, tenant: { equals: organization.id } },
                      limit: 1,
                      depth: 0,
                      user,
                      overrideAccess: false,
                 })
            ).docs[0]
          : undefined
     if (id && !current) return { status: 'error', formError: 'generic' }
     const moved = current !== undefined && relationId(current.outlet) !== outlet.id
     if (moved && !pin) return { status: 'error', fieldErrors: { pin: 'pinNewBranch' } }
     const shifts = shiftsFor(organization, outlet).filter((s) => s.key !== ALL_DAY.key)
     if (shiftKey && !shifts.some((s) => s.key === shiftKey)) {
          return { status: 'error', fieldErrors: { shiftKey: 'required' } }
     }

     const data = {
          name,
          role,
          outlet: outlet.id,
          shiftKey,
          autoClock,
          ...(pin ? { pinDigest: pinDigest(payload.secret, outlet.id, pin) } : {}),
     }
     try {
          if (id) {
               // Moving: their open shift belongs to the old branch — it closes now (report saved)
               if (moved) {
                    const open = await payload.find({
                         collection: 'staff-shifts',
                         where: { staff: { equals: id }, status: { equals: 'open' } },
                         pagination: false,
                         depth: 0,
                         overrideAccess: true,
                    })
                    for (const doc of open.docs) await closeShift(payload, doc, 'owner', Date.now())
               }
               const { docs } = await payload.update({
                    collection: 'staff-members',
                    where: { id: { equals: id }, tenant: { equals: organization.id } },
                    data,
                    depth: 0,
                    user,
                    overrideAccess: false,
               })
               if (docs.length === 0) return { status: 'error', formError: 'generic' }
          } else {
               await payload.create({
                    collection: 'staff-members',
                    data: {
                         ...data,
                         pinDigest: data.pinDigest ?? '',
                         tenant: organization.id,
                         active: true,
                    },
                    depth: 0,
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          const code = staffErrorFrom(error)
          if (code === 'pinTaken') return { status: 'error', fieldErrors: { pin: code } }
          if (code === 'generic') {
               payload.logger.error({ err: error, msg: 'Staff: saving a staff member failed' })
          }
          return { status: 'error', formError: code }
     }
     revalidatePath(APP_ROUTES.staff)
     return { status: 'idle' }
}

/** One staff member of this restaurant, changed as the owner */
async function updateMember(
     rawId: unknown,
     data: { active?: boolean; autoClock?: boolean },
): Promise<StaffResult> {
     const ctx = await owner()
     const id = idSchema.safeParse(rawId)
     if (!ctx || !id.success) return { ok: false, error: 'generic' }
     const { payload, user, organization } = ctx
     try {
          const { docs } = await payload.update({
               collection: 'staff-members',
               where: { id: { equals: id.data }, tenant: { equals: organization.id } },
               data,
               depth: 0,
               user,
               overrideAccess: false,
          })
          if (docs.length === 0) return { ok: false, error: 'generic' }
          // Switched off while working: their shift closes now (the report is saved)
          if (data.active === false) {
               const open = await payload.find({
                    collection: 'staff-shifts',
                    where: { staff: { equals: id.data }, status: { equals: 'open' } },
                    pagination: false,
                    depth: 0,
                    overrideAccess: true,
               })
               const now = Date.now()
               for (const doc of open.docs) await closeShift(payload, doc, 'owner', now)
          }
     } catch (error) {
          const code = staffErrorFrom(error)
          if (code === 'generic') payload.logger.error({ err: error, msg: 'Staff: update failed' })
          return { ok: false, error: code }
     }
     return saved()
}

/** Switch a staff member off (can't sign in, frees a seat) or on again (takes a seat) */
export async function setStaffActive(rawId: unknown, rawActive: unknown): Promise<StaffResult> {
     const active = z.boolean().safeParse(rawActive)
     if (!active.success) return { ok: false, error: 'generic' }
     return updateMember(rawId, { active: active.data })
}

/** The row's Auto switch: their time follows their shift (on) or Clock in / out by hand (off) */
export async function setStaffAuto(rawId: unknown, rawOn: unknown): Promise<StaffResult> {
     const on = z.boolean().safeParse(rawOn)
     if (!on.success) return { ok: false, error: 'generic' }
     return updateMember(rawId, { autoClock: on.data })
}

/** The owner closes someone's open shift (they forgot): the report is saved, closed by the owner */
export async function closeStaffShift(rawShiftId: unknown): Promise<StaffResult> {
     const ctx = await owner()
     const id = idSchema.safeParse(rawShiftId)
     if (!ctx || !id.success) return { ok: false, error: 'generic' }
     const { payload, user, organization } = ctx
     try {
          const { docs } = await payload.find({
               collection: 'staff-shifts',
               where: {
                    id: { equals: id.data },
                    tenant: { equals: organization.id },
                    status: { equals: 'open' },
               },
               limit: 1,
               depth: 0,
               user,
               overrideAccess: false,
          })
          if (!docs[0]) return { ok: false, error: 'notOnShift' }
          await closeShift(payload, docs[0], 'owner', Date.now())
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: closing a shift failed' })
          return { ok: false, error: 'generic' }
     }
     return saved()
}

/** How far back a person's detail goes */
const DETAIL_DAYS_MS = 30 * 24 * 3600_000

/**
 * A staff member's detail (decided 2026-12-04), the last 30 days, newest first: their shifts (clock
 * in / out, worked, breaks, served, collected) and their PIN sign-ins — the Staff page's 👁 View.
 */
export async function staffDetail(
     rawId: unknown,
): Promise<{ ok: true; signIns: SignInEntry[]; shifts: ShiftEntry[] } | { ok: false }> {
     const ctx = await owner()
     const id = idSchema.safeParse(rawId)
     if (!ctx || !id.success) return { ok: false }
     const { payload, user, organization } = ctx
     const { totalDocs } = await payload.count({
          collection: 'staff-members',
          where: { id: { equals: id.data }, tenant: { equals: organization.id } },
          user,
          overrideAccess: false,
     })
     if (!totalDocs) return { ok: false }
     const since = Date.now() - DETAIL_DAYS_MS
     const [signIns, shifts] = await Promise.all([
          loadSignIns(payload, { organizationId: organization.id, since, staffId: id.data }),
          payload.find({
               collection: 'staff-shifts',
               where: {
                    tenant: { equals: organization.id },
                    staff: { equals: id.data },
                    clockIn: { greater_than_equal: new Date(since).toISOString() },
               },
               sort: '-clockIn',
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          }),
     ])
     return {
          ok: true,
          signIns,
          shifts: shifts.docs.map((d) => {
               const report = d.status === 'closed' ? asShiftReport(d.report) : null
               return {
                    id: d.id,
                    outletId: relationId(d.outlet) ?? 0,
                    shiftName: d.shift?.name ?? '',
                    planned:
                         d.planned?.from && d.planned.to
                              ? { from: Date.parse(d.planned.from), to: Date.parse(d.planned.to) }
                              : null,
                    lateMinutes: report?.lateMinutes ?? null,
                    earlyMinutes: report?.earlyMinutes ?? null,
                    clockIn: Date.parse(d.clockIn),
                    clockOut: d.clockOut ? Date.parse(d.clockOut) : null,
                    open: d.status === 'open',
                    workedMinutes: report?.workedMinutes ?? null,
                    breakMinutes: report?.breakMinutes ?? null,
                    served: report?.served ?? null,
                    total: report?.total ?? null,
               }
          }),
     }
}
