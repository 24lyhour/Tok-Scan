'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { AuthenticationError, LockedAuth } from 'payload'

import {
     clearAuthCookie,
     endDeviceRows,
     endSession,
     endStaffDevice,
     getCurrentUser,
     getOrgContext,
     getStaffDevice,
     setAuthCookie,
     signInStaff,
     signOutStaff,
     startStaffDevice,
} from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { lockedFor, rightPin, wrongPin } from '../server/attempts'
import { staffByPin } from '../server/pin'
import { recordSignIn, recordSignOut } from '../server/sign-ins'
import { openAutoShift, openShiftOf } from '../server/shifts'
import type { StaffErrorCode } from '../validation/errors'
import { exitStaffModeSchema, pinSchema } from '../validation/staff-member.schema'

/** `home`: where the signed-in person starts (My shift, or the kitchen display) */
export type PinResult =
     { ok: true; home: string } | { ok: false; error: StaffErrorCode; seconds?: number }

/**
 * The PIN pad (Module 12 spec §3): a device in staff mode, an active staff member of its branch
 * with this PIN → signed in on this device (12 h); an Auto staff member's shift opens by itself.
 * 5 wrong PINs lock the pad for 60 s. Same answer for "no such PIN" and "switched off". A cook on
 * shift starts on the kitchen display (Module 6); everyone else on My shift.
 */
export async function pinSignIn(rawPin: unknown): Promise<PinResult> {
     const device = await getStaffDevice()
     if (!device) return { ok: false, error: 'signedOut' }
     const pin = pinSchema.safeParse(rawPin)
     if (!pin.success) return { ok: false, error: 'pinFormat' }

     const locked = lockedFor(device.deviceId)
     if (locked) return { ok: false, error: 'pinLocked', seconds: locked }
     const { payload } = await getCurrentUser()
     const member = await staffByPin(payload, device.outletId, pin.data)
     if (!member || member.active === false) {
          return wrongPin(device.deviceId)
               ? { ok: false, error: 'pinLocked', seconds: lockedFor(device.deviceId) }
               : { ok: false, error: 'pinWrong' }
     }
     rightPin(device.deviceId)

     const now = Date.now()
     let home: string = APP_ROUTES.myShift
     try {
          await signInStaff(payload, device, { id: member.id, name: member.name })
          await recordSignIn(payload, device, member.id)
          await payload.update({
               collection: 'staff-members',
               id: member.id,
               data: { lastActiveAt: new Date(now).toISOString() },
               depth: 0,
               overrideAccess: true,
          })
          const { organization, outlet } = await getOrgContext()
          const shift =
               (await openAutoShift(payload, { organization, outlet }, member, now)) ??
               (await openShiftOf(payload, member.id, now))
          // A cook on shift starts on the kitchen display; off shift → My shift, to clock in first
          if (member.role === 'kitchen' && shift) home = APP_ROUTES.kitchen
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: PIN sign-in failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true, home }
}

/** "Switch staff": the person signs out, the device stays in staff mode (→ PIN pad) */
export async function switchStaff(): Promise<never> {
     const device = await getStaffDevice()
     if (device) {
          const { payload } = await getCurrentUser()
          await recordSignOut(payload, { deviceId: device.deviceId }, 'signedOut')
     }
     await signOutStaff()
     redirect(APP_ROUTES.staffSignIn)
}

export type ExitState = { error: StaffErrorCode | null }

/**
 * Exit staff mode: the owner who started it types their password (the same check and lock-out as
 * the login page); they are signed back in and the device pass is removed.
 */
export async function exitStaffMode(_prev: ExitState, formData: FormData): Promise<ExitState> {
     const device = await getStaffDevice()
     if (!device) redirect(APP_ROUTES.staff)
     const parsed = exitStaffModeSchema.safeParse(formValues(formData))
     if (!parsed.success) return { error: 'required' }
     const { payload } = await getCurrentUser()
     try {
          const { token, exp } = await payload.login({
               collection: 'users',
               data: { email: device.owner.email, password: parsed.data.password },
          })
          if (!token) return { error: 'generic' }
          await setAuthCookie(payload, token, exp)
     } catch (error) {
          if (error instanceof LockedAuth) return { error: 'pinLocked' }
          if (error instanceof AuthenticationError) return { error: 'passwordWrong' }
          payload.logger.error({ err: error, msg: 'Staff: exit staff mode failed' })
          return { error: 'generic' }
     }
     await recordSignOut(payload, { deviceId: device.deviceId }, 'deviceEnded')
     await endStaffDevice(payload)
     redirect(APP_ROUTES.staff)
}

/**
 * Staff → "Use this device for staff sign-in" (owner only, from their own browser): the owner is
 * signed out HERE (their session ends) and the device keeps a pass for this branch → PIN pad.
 */
export async function startStaffMode(): Promise<{ ok: false } | never> {
     const { payload, user, organization, outlet, can, staffMode } = await getOrgContext()
     if (staffMode || !can.manageStaff) return { ok: false }
     const sid = (user as { _sid?: string })._sid
     if (sid) {
          await endSession(payload, 'users', user.id, sid).catch((error: unknown) =>
               payload.logger.error({ err: error, msg: 'Staff mode: could not end the session' }),
          )
     }
     await clearAuthCookie(payload)
     await startStaffDevice(payload, {
          organizationId: organization.id,
          outletId: outlet.id,
          ownerId: user.id,
          ownerName: user.name?.trim() || user.email,
          epoch: outlet.staffDevices?.epoch ?? 0,
     })
     redirect(APP_ROUTES.staffSignIn)
}

/** Staff → "Sign out all staff devices" of this branch (a lost tablet): every pass stops working */
export async function signOutStaffDevices(): Promise<{ ok: boolean }> {
     const { payload, outlet, can, staffMode } = await getOrgContext()
     if (staffMode || !can.manageStaff) return { ok: false }
     try {
          await payload.update({
               collection: 'outlets',
               id: outlet.id,
               data: { staffDevices: { epoch: (outlet.staffDevices?.epoch ?? 0) + 1 } },
               depth: 0,
               overrideAccess: true,
          })
          await endDeviceRows(payload, { outletId: outlet.id }, 'signedOutAll')
          await recordSignOut(payload, { outletId: outlet.id }, 'deviceEnded')
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: signing out devices failed' })
          return { ok: false }
     }
     return { ok: true }
}

/**
 * Staff → device list → "Sign out" one device (decided 2026-12-04): it stops working at once
 * (back to the owner's login there); the others stay. Owner only, their own restaurant's devices.
 */
export async function signOutStaffDevice(rawId: unknown): Promise<{ ok: boolean }> {
     const { payload, organization, can, staffMode } = await getOrgContext()
     const id = z.number().int().positive().safeParse(rawId)
     if (staffMode || !can.manageStaff || !id.success) return { ok: false }
     try {
          const { docs } = await payload.find({
               collection: 'staff-devices',
               where: { id: { equals: id.data }, tenant: { equals: organization.id } },
               select: { deviceId: true },
               limit: 1,
               depth: 0,
               overrideAccess: true,
          })
          const ended = await endDeviceRows(
               payload,
               { organizationId: organization.id, id: id.data },
               'signedOut',
          )
          if (ended === 0) return { ok: false }
          if (docs[0]) {
               await recordSignOut(payload, { deviceId: docs[0].deviceId }, 'deviceEnded')
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: signing out a device failed' })
          return { ok: false }
     }
     revalidatePath(APP_ROUTES.staff)
     return { ok: true }
}
