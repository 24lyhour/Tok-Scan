import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * The guest's private link to their visit's bill (`?v=`): the visit id, signed with the server
 * secret. The phone that asked for the bill keeps it, so it can still show the receipt once the
 * table is closed — the next guests at the table (who only have the QR code) never can.
 */
const sign = (secret: string, id: number) =>
     createHmac('sha256', secret).update(`bill:${id}`).digest('base64url').slice(0, 22)

export const visitLink = (secret: string, sessionId: number) =>
     `${sessionId}.${sign(secret, sessionId)}`

/** The visit id of a link, or null when it isn't one we signed */
export function readVisitLink(secret: string, link: string | undefined): number | null {
     const [id, signature] = (link ?? '').split('.')
     const sessionId = Number(id)
     if (!Number.isInteger(sessionId) || sessionId <= 0 || !signature) return null
     const expected = Buffer.from(sign(secret, sessionId))
     const given = Buffer.from(signature)
     return expected.length === given.length && timingSafeEqual(expected, given) ? sessionId : null
}
