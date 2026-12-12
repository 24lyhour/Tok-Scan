import 'server-only'

import { timingSafeEqual } from 'node:crypto'

/**
 * Is this the request Vercel Cron sends? (`Authorization: Bearer $CRON_SECRET`, vercel.json →
 * crons). Without CRON_SECRET set, nobody can call a cron route.
 */
export function fromCron(request: Request): boolean {
     const secret = process.env.CRON_SECRET
     if (!secret) return false
     const given = Buffer.from(request.headers.get('authorization') ?? '')
     const wanted = Buffer.from(`Bearer ${secret}`)
     return given.length === wanted.length && timingSafeEqual(given, wanted)
}
