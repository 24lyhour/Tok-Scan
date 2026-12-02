'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getOrgContext } from '@/modules/tenancy'
import { ALL_DAY, shiftsFor } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { staffErrorFrom } from '../../server/errors'
import { pinDigest } from '../../server/pin'
import { closeShift } from '../../server/shifts'
import { type StaffFormState, type StaffResult, validate } from '../../validation/errors'
import { type StaffMemberField, staffMemberSchema } from '../../validation/staff-member.schema'

/**
 * Staff page actions — the owner only, from their own browser (never a device in staff mode), and
 * only staff of the branch they are working in. Writes run as the owner (access rules + the
 * collection's hooks: same restaurant, plan seats).
 */
async function owner() {
     const ctx = await getOrgContext()
     return !ctx.staffMode && ctx.can.manageStaff ? ctx : null
}

const idSchema = z.number().int().positive()

const saved = (): StaffResult => {
     revalidatePath(APP_ROUTES.staff)
     return { ok: true }
}

/** Add or edit a staff member: name, role, work shift, Auto clock-in, PIN (stored as a digest) */
export async function saveStaffMember(
     _prev: StaffFormState<StaffMemberField>,
     formData: FormData,
): Promise<StaffFormState<StaffMemberField>> {
     const ctx = await owner()
     if (!ctx) return { status: 'error', formError: 'generic' }
     const { payload, user, organization, outlet } = ctx

     const result = validate(staffMemberSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { id, name, role, shiftKey, autoClock, pin } = result.data
     const shifts = shiftsFor(organization, outlet).filter((s) => s.key !== ALL_DAY.key)
     if (shiftKey && !shifts.some((s) => s.key === shiftKey)) {
          return { status: 'error', fieldErrors: { shiftKey: 'required' } }
     }

     const data = {
          name,
          role,
          shiftKey,
          autoClock,
          ...(pin ? { pinDigest: pinDigest(payload.secret, outlet.id, pin) } : {}),
     }
     try {
          if (id) {
               const { docs } = await payload.update({
                    collection: 'staff-members',
                    where: {
                         id: { equals: id },
                         tenant: { equals: organization.id },
                         outlet: { equals: outlet.id },
                    },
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
                         outlet: outlet.id,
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

/** One staff member of this branch, changed as the owner */
async function updateMember(
     rawId: unknown,
     data: { active?: boolean; autoClock?: boolean },
): Promise<StaffResult> {
     const ctx = await owner()
     const id = idSchema.safeParse(rawId)
     if (!ctx || !id.success) return { ok: false, error: 'generic' }
     const { payload, user, organization, outlet } = ctx
     try {
          const { docs } = await payload.update({
               collection: 'staff-members',
               where: {
                    id: { equals: id.data },
                    tenant: { equals: organization.id },
                    outlet: { equals: outlet.id },
               },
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
     const { payload, user, organization, outlet } = ctx
     try {
          const { docs } = await payload.find({
               collection: 'staff-shifts',
               where: {
                    id: { equals: id.data },
                    tenant: { equals: organization.id },
                    outlet: { equals: outlet.id },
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
