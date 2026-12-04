import 'server-only'

import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

import { cookies, headers } from 'next/headers'
import type { Payload } from 'payload'

import { MANAGER_ROLES, orgIdsWithRole } from '@/modules/core/payload'
import type { User } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import type { DeviceEndReason } from '../../collections/staff-devices/collection'
import { deviceLabel } from '../logic/device-label'
import { authCookieOptions } from './session'

/**
 * Staff mode (Module 12 spec §3). A restaurant device the owner hands to the team keeps a signed
 * DEVICE PASS (this organization + branch, the owner who started it) instead of the owner's login:
 * deleting it leaves no access at all. Staff sign in on it with their PIN, which adds a second
 * signed cookie (who is working, 12 h). Both are httpOnly, signed with the server secret
 * (HMAC-SHA256) and expire; `outlets.staffDevices.epoch` revokes every pass of a branch at once.
 * Each pass has a row in `staff-devices` (the device list on Staff): a pass whose row is ended —
 * Exit staff mode, or the owner signed that one device out — stops working at once.
 */
const DEVICE_COOKIE = 'tok-staff-device'
const MEMBER_COOKIE = 'tok-staff-member'
const DEVICE_DAYS = 30
const MEMBER_HOURS = 12
/** "Last active" is written at most this often (not on every request) */
const SEEN_EVERY_MS = 5 * 60_000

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
     if (!(await deviceStillOn(payload, pass))) return null
     return {
          owner: { ...owner, collection: 'users' },
          organizationId: pass.o,
          outletId: pass.b,
          deviceId: pass.i,
     }
}

const browserLabel = async () => deviceLabel((await headers()).get('user-agent'))

/**
 * This pass's row in the device list: ended → the pass no longer works. A pass from before the
 * list existed gets its row now. "Last active" is kept fresh (every few minutes at most).
 */
async function deviceStillOn(payload: Payload, pass: DevicePass): Promise<boolean> {
     const { docs } = await payload.find({
          collection: 'staff-devices',
          where: { deviceId: { equals: pass.i } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const row = docs[0]
     const now = Date.now()
     try {
          if (!row) {
               await payload.create({
                    collection: 'staff-devices',
                    data: {
                         tenant: pass.o,
                         outlet: pass.b,
                         deviceId: pass.i,
                         label: await browserLabel(),
                         startedBy: pass.u,
                         startedAt: new Date(now).toISOString(),
                         lastSeenAt: new Date(now).toISOString(),
                    },
                    depth: 0,
                    overrideAccess: true,
               })
               return true
          }
          if (row.endedAt) return false
          if (!row.lastSeenAt || now - Date.parse(row.lastSeenAt) > SEEN_EVERY_MS) {
               await payload.update({
                    collection: 'staff-devices',
                    id: row.id,
                    data: { lastSeenAt: new Date(now).toISOString() },
                    depth: 0,
                    overrideAccess: true,
               })
          }
     } catch (error) {
          // The list is a convenience: a failed write never locks the team out
          payload.logger.error({ err: error, msg: 'Staff device: updating its row failed' })
          return !row?.endedAt
     }
     return true
}

/** Put this device in staff mode (the caller signs the owner out); it joins the device list */
export async function startStaffDevice(
     payload: Payload,
     input: {
          organizationId: number
          outletId: number
          ownerId: number
          ownerName: string
          epoch: number
     },
) {
     const now = Date.now()
     const expires = now + DEVICE_DAYS * 24 * 3600_000
     const deviceId = randomUUID()
     await payload.create({
          collection: 'staff-devices',
          data: {
               tenant: input.organizationId,
               outlet: input.outletId,
               deviceId,
               label: await browserLabel(),
               startedBy: input.ownerId,
               startedByName: input.ownerName,
               startedAt: new Date(now).toISOString(),
               lastSeenAt: new Date(now).toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
     const token = signPass(payload.secret, {
          k: 'device',
          o: input.organizationId,
          b: input.outletId,
          u: input.ownerId,
          e: input.epoch,
          i: deviceId,
          x: inSeconds(expires),
     })
     const jar = await cookies()
     jar.set(DEVICE_COOKIE, token, authCookieOptions(inSeconds(expires)))
     jar.delete({ name: MEMBER_COOKIE, path: '/' })
}

/** Mark device rows ended (they stop working at once) */
export async function endDeviceRows(
     payload: Payload,
     where: { deviceId: string } | { outletId: number } | { organizationId: number; id: number },
     reason: DeviceEndReason,
): Promise<number> {
     const { docs } = await payload.update({
          collection: 'staff-devices',
          where: {
               endedAt: { exists: false },
               ...('deviceId' in where
                    ? { deviceId: { equals: where.deviceId } }
                    : 'outletId' in where
                      ? { outlet: { equals: where.outletId } }
                      : { id: { equals: where.id }, tenant: { equals: where.organizationId } }),
          },
          data: { endedAt: new Date().toISOString(), endedReason: reason },
          depth: 0,
          overrideAccess: true,
     })
     return docs.length
}

/** Leave staff mode on this device (both cookies; its row in the device list ends) */
export async function endStaffDevice(payload: Payload) {
     const jar = await cookies()
     const pass = readPass(payload.secret, jar.get(DEVICE_COOKIE)?.value)
     if (pass?.k === 'device') {
          await endDeviceRows(payload, { deviceId: pass.i }, 'exited').catch((error: unknown) =>
               payload.logger.error({ err: error, msg: 'Staff device: ending its row failed' }),
          )
     }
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

/** A staff member signed in with their PIN on this device (the device list shows who, when) */
export async function signInStaff(
     payload: Payload,
     device: StaffDevice,
     staff: { id: number; name: string },
) {
     const staffId = staff.id
     const expires = Date.now() + MEMBER_HOURS * 3600_000
     const token = signPass(payload.secret, {
          k: 'member',
          s: staffId,
          b: device.outletId,
          d: device.deviceId,
          x: inSeconds(expires),
     })
     ;(await cookies()).set(MEMBER_COOKIE, token, authCookieOptions(inSeconds(expires)))
     await payload
          .update({
               collection: 'staff-devices',
               where: { deviceId: { equals: device.deviceId } },
               data: { staffName: staff.name, staffAt: new Date().toISOString() },
               depth: 0,
               overrideAccess: true,
          })
          .catch((error: unknown) =>
               payload.logger.error({
                    err: error,
                    msg: 'Staff device: saving who signed in failed',
               }),
          )
}

/** Back to the PIN pad */
export async function signOutStaff() {
     ;(await cookies()).delete({ name: MEMBER_COOKIE, path: '/' })
}
