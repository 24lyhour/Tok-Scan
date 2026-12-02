import 'server-only'

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

import { cookies } from 'next/headers'
import type { Payload } from 'payload'

import { MANAGER_ROLES, orgIdsWithRole } from '@/modules/core/payload'
import type { User } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { authCookieOptions } from './session'

/**
 * Staff mode (Module 12 spec §3). A restaurant device the owner hands to the team keeps a signed
 * DEVICE PASS (this organization + branch, the owner who started it) instead of the owner's login:
 * deleting it leaves no access at all. Staff sign in on it with their PIN, which adds a second
 * signed cookie (who is working, 12 h). Both are httpOnly, signed with the server secret
 * (HMAC-SHA256) and expire; `outlets.staffDevices.epoch` revokes every pass of a branch at once.
 */
const DEVICE_COOKIE = 'tok-staff-device'
const MEMBER_COOKIE = 'tok-staff-member'
const DEVICE_DAYS = 30
const MEMBER_HOURS = 12

type DevicePass = {
     k: 'device'
     /** organization · branch · owner who started staff mode */
     o: number
     b: number
     u: number
     /** the branch's staffDevices.epoch when it started */
     e: number
     /** this device's id (binds the staff cookie to it) */
     i: string
     /** expiry, seconds since 1970 */
     x: number
}
type MemberPass = { k: 'member'; s: number; b: number; d: string; x: number }

const base64url = (value: Buffer | string) => Buffer.from(value).toString('base64url')
const sign = (secret: string, body: string) =>
     createHmac('sha256', secret).update(body).digest('base64url')

/** "body.signature" */
export function signPass(secret: string, pass: DevicePass | MemberPass): string {
     const body = base64url(JSON.stringify(pass))
     return `${body}.${sign(secret, body)}`
}

/** The pass inside a token, if its signature is ours and it has not expired */
export function readPass(
     secret: string,
     token: string | undefined,
     now = Date.now(),
): DevicePass | MemberPass | null {
     const [body, signature, extra] = (token ?? '').split('.')
     if (!body || !signature || extra !== undefined) return null
     const expected = Buffer.from(sign(secret, body))
     const given = Buffer.from(signature)
     if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
     try {
          const pass = JSON.parse(Buffer.from(body, 'base64url').toString()) as
               DevicePass | MemberPass
          return typeof pass.x === 'number' && pass.x * 1000 > now ? pass : null
     } catch {
          return null
     }
}

const inSeconds = (ms: number) => Math.floor(ms / 1000)

/** The device in staff mode, checked against the database: owner, branch and epoch still valid */
export type StaffDevice = {
     /** The owner who started staff mode — Payload reads run with their access rules */
     owner: User
     organizationId: number
     outletId: number
     deviceId: string
}

export async function readStaffDevice(payload: Payload): Promise<StaffDevice | null> {
     const jar = await cookies()
     const pass = readPass(payload.secret, jar.get(DEVICE_COOKIE)?.value)
     if (pass?.k !== 'device') return null
     const [outlet, owner] = await Promise.all([
          payload
               .findByID({ collection: 'outlets', id: pass.b, depth: 0, overrideAccess: true })
               .catch(() => null),
          payload
               .findByID({ collection: 'users', id: pass.u, depth: 0, overrideAccess: true })
               .catch(() => null),
     ])
     if (!outlet || !owner) return null
     if (relationId(outlet.tenant) !== pass.o) return null
     if ((outlet.staffDevices?.epoch ?? 0) !== pass.e) return null
     // Still the owner / an admin of this restaurant
     if (!orgIdsWithRole(owner, MANAGER_ROLES).includes(pass.o)) return null
     return {
          owner: { ...owner, collection: 'users' },
          organizationId: pass.o,
          outletId: pass.b,
          deviceId: pass.i,
     }
}

/** Put this device in staff mode (the caller signs the owner out) */
export async function startStaffDevice(
     payload: Payload,
     input: { organizationId: number; outletId: number; ownerId: number; epoch: number },
) {
     const expires = Date.now() + DEVICE_DAYS * 24 * 3600_000
     const token = signPass(payload.secret, {
          k: 'device',
          o: input.organizationId,
          b: input.outletId,
          u: input.ownerId,
          e: input.epoch,
          i: randomUUID(),
          x: inSeconds(expires),
     })
     const jar = await cookies()
     jar.set(DEVICE_COOKIE, token, authCookieOptions(inSeconds(expires)))
     jar.delete({ name: MEMBER_COOKIE, path: '/' })
}

/** Leave staff mode on this device (both cookies) */
export async function endStaffDevice() {
     const jar = await cookies()
     jar.delete({ name: DEVICE_COOKIE, path: '/' })
     jar.delete({ name: MEMBER_COOKIE, path: '/' })
}

/** The staff member signed in on this device (id only — the caller loads and checks them) */
export async function readSignedInStaffId(
     payload: Payload,
     device: StaffDevice,
): Promise<number | null> {
     const pass = readPass(payload.secret, (await cookies()).get(MEMBER_COOKIE)?.value)
     if (pass?.k !== 'member') return null
     return pass.b === device.outletId && pass.d === device.deviceId ? pass.s : null
}

/** A staff member signed in with their PIN on this device */
export async function signInStaff(payload: Payload, device: StaffDevice, staffId: number) {
     const expires = Date.now() + MEMBER_HOURS * 3600_000
     const token = signPass(payload.secret, {
          k: 'member',
          s: staffId,
          b: device.outletId,
          d: device.deviceId,
          x: inSeconds(expires),
     })
     ;(await cookies()).set(MEMBER_COOKIE, token, authCookieOptions(inSeconds(expires)))
}

/** Back to the PIN pad */
export async function signOutStaff() {
     ;(await cookies()).delete({ name: MEMBER_COOKIE, path: '/' })
}
