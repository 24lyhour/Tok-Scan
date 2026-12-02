import 'server-only'

import { createHmac } from 'node:crypto'

import type { Payload } from 'payload'

import type { StaffMember } from '@/payload-types'

/**
 * A PIN is never stored: only an HMAC of branch + PIN with the server secret. The same PIN in two
 * branches gives two digests; the digest finds the staff member (unique per branch) and proves the
 * PIN without keeping it. A database copy without the secret reveals no PIN.
 */
export const pinDigest = (secret: string, outletId: number, pin: string) =>
     createHmac('sha256', secret).update(`staff-pin:${outletId}:${pin}`).digest('hex')

/** The staff member of this branch with this PIN (switched off ones too — the caller decides) */
export async function staffByPin(
     payload: Payload,
     outletId: number,
     pin: string,
): Promise<StaffMember | null> {
     const { docs } = await payload.find({
          collection: 'staff-members',
          where: {
               outlet: { equals: outletId },
               pinDigest: { equals: pinDigest(payload.secret, outletId, pin) },
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0] ?? null
}
