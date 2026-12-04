import 'server-only'

import type { Payload, Where } from 'payload'

import { relationId } from '@/shared/lib/payload'

import type { SignOutKind } from '../collections/staff-sign-ins/constants'
import { closeSignIn, signInState } from '../logic/sign-ins'
import type { SignInEntry } from '../types'

/**
 * The staff sign-in log (decided 2026-12-04): a row per PIN sign-in, closed when the person signs
 * out, the next person signs in on that device, or the device leaves staff mode. Written as
 * tok-scan's server, best effort: the log never stops anyone signing in or out.
 */

type DeviceRef = { organizationId: number; outletId: number; deviceId: string }

/** Close the open sign-ins of one device or of a whole branch, `how` (or expired, if it was) */
async function closeOpen(
     payload: Payload,
     where: { deviceId: string } | { outletId: number },
     how: SignOutKind,
) {
     const { docs } = await payload.find({
          collection: 'staff-sign-ins',
          where: {
               signedOutAt: { exists: false },
               ...('deviceId' in where
                    ? { deviceId: { equals: where.deviceId } }
                    : { outlet: { equals: where.outletId } }),
          },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const now = Date.now()
     for (const row of docs) {
          const { signedOutAt, endedHow } = closeSignIn(row.signedInAt, how, now)
          await payload.update({
               collection: 'staff-sign-ins',
               id: row.id,
               data: { signedOutAt: new Date(signedOutAt).toISOString(), endedHow },
               depth: 0,
               overrideAccess: true,
          })
     }
}

/** Someone signed in with their PIN on this device: whoever was before them is signed out */
export async function recordSignIn(payload: Payload, device: DeviceRef, staffId: number) {
     try {
          await closeOpen(payload, { deviceId: device.deviceId }, 'switched')
          const { docs } = await payload.find({
               collection: 'staff-devices',
               where: { deviceId: { equals: device.deviceId } },
               select: { label: true },
               limit: 1,
               depth: 0,
               overrideAccess: true,
          })
          await payload.create({
               collection: 'staff-sign-ins',
               data: {
                    tenant: device.organizationId,
                    outlet: device.outletId,
                    staff: staffId,
                    deviceId: device.deviceId,
                    deviceLabel: docs[0]?.label ?? '',
                    signedInAt: new Date().toISOString(),
               },
               depth: 0,
               overrideAccess: true,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: saving a sign-in failed' })
     }
}

/** Signed out: on one device (Sign out, Exit staff mode, the owner signed it out) or a branch */
export async function recordSignOut(
     payload: Payload,
     where: { deviceId: string } | { outletId: number },
     how: SignOutKind,
) {
     try {
          await closeOpen(payload, where, how)
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Staff: saving a sign-out failed' })
     }
}

/** The restaurant's sign-ins since `since`, newest first (optionally one person's) */
export async function loadSignIns(
     payload: Payload,
     input: { organizationId: number; since: number; staffId?: number },
): Promise<SignInEntry[]> {
     const where: Where = {
          tenant: { equals: input.organizationId },
          signedInAt: { greater_than_equal: new Date(input.since).toISOString() },
          ...(input.staffId ? { staff: { equals: input.staffId } } : {}),
     }
     const { docs } = await payload.find({
          collection: 'staff-sign-ins',
          where,
          sort: '-signedInAt',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const now = Date.now()
     return docs.map((row) => ({
          id: row.id,
          staffId: relationId(row.staff) ?? 0,
          outletId: relationId(row.outlet) ?? 0,
          deviceLabel: row.deviceLabel ?? '',
          signedInAt: Date.parse(row.signedInAt),
          ...signInState(row, now),
     }))
}
