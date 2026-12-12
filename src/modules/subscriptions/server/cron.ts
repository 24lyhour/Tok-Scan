import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { fromCron } from '@/shared/lib/cron-auth'

import { chargeDueAutopays } from './autopay'
import { dailyPlanJob } from './invoices'

/**
 * GET /cron/subscriptions — once a day, just after midnight in Phnom Penh (vercel.json → crons):
 * paid plan changes booked for today switch on, and unpaid invoices that no longer fit are
 * voided, and auto-renew charges the saved cards whose month is about to end. Only Vercel Cron may call it (CRON_SECRET). Each Plan & billing page does the same for
 * its own restaurant, so a late run never leaves an owner on the wrong plan for long.
 */
export async function subscriptionsCron(request: Request): Promise<Response> {
     if (!fromCron(request)) return Response.json({ error: 'unauthorized' }, { status: 401 })
     const payload = await getPayload({ config })
     const result = await dailyPlanJob(payload)
     const renewed = await chargeDueAutopays(payload)
     payload.logger.info({ msg: 'Plan & billing: daily job', ...result, renewed })
     return Response.json({ ok: true, ...result, renewed })
}
