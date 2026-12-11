import { timingSafeEqual } from 'node:crypto'

import config from '@payload-config'
import { getPayload } from 'payload'

import { refreshAutoRates } from './market-rate'
import { syncAllRates } from './rates'

/** Is this the request Vercel Cron sends? (`Authorization: Bearer $CRON_SECRET`) */
function fromCron(request: Request): boolean {
     const secret = process.env.CRON_SECRET
     if (!secret) return false
     const given = Buffer.from(request.headers.get('authorization') ?? '')
     const wanted = Buffer.from(`Bearer ${secret}`)
     return given.length === wanted.length && timingSafeEqual(given, wanted)
}

/**
 * GET /cron/exchange-rate — once a day, just after midnight in Phnom Penh (vercel.json → crons):
 * rates scheduled for today become each branch's saved rate, and branches on Automatic get today's
 * market rate. Only Vercel Cron may call it (CRON_SECRET); without the secret
 * set, nobody can. Locally: `yarn rate:refresh`, or Refresh now in Settings → Payments.
 */
export async function exchangeRateCron(request: Request): Promise<Response> {
     if (!fromCron(request)) return Response.json({ error: 'unauthorized' }, { status: 401 })
     const payload = await getPayload({ config })
     // Rates scheduled for today first (they started at 00:00), then today's market rate
     const scheduled = await syncAllRates(payload)
     const result = await refreshAutoRates(payload)
     payload.logger.info({ msg: 'Exchange rate: daily refresh', scheduled, ...result })
     // 503 when the source is down, so the failure shows in Vercel's cron log
     return Response.json(result, { status: result.ok ? 200 : 503 })
}
