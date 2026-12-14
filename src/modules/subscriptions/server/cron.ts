import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { fromCron } from '@/shared/lib/cron-auth'

import { problemText } from '../logic/staff-alert'
import { chargeDueAutopays } from './autopay'
import { dailyPlanJob } from './invoices'
import { sendAutoRenewReminders } from './reminders'
import { alertStaff } from './staff-alert'

/**
 * GET /cron/subscriptions — once a day, just after midnight in Phnom Penh (vercel.json → crons):
 * paid plan changes booked for today switch on, and unpaid invoices that no longer fit are
 * voided, auto-renew charges the saved cards whose month is about to end, and owners get their
 * reminder emails (renews soon, card expires). What it can't do by itself (a renewal held, auto-
 * renew stopped, an error) is emailed to tok-scan staff. Only Vercel Cron may call it
 * (CRON_SECRET). Each Plan & billing page applies booked plans for its own restaurant, so a late run
 * never leaves an owner on the wrong plan for long.
 */
export async function subscriptionsCron(request: Request): Promise<Response> {
     if (!fromCron(request)) return Response.json({ error: 'unauthorized' }, { status: 401 })
     const payload = await getPayload({ config })
     try {
          const result = await dailyPlanJob(payload)
          const { problems: chargeProblems, ...renewed } = await chargeDueAutopays(payload)
          const { problems: emailProblems, sent: reminded } = await sendAutoRenewReminders(payload)
          const problems = [...chargeProblems, ...emailProblems]
          // Anything it couldn't do by itself: tok-scan staff are told (one email)
          if (problems.length) await alertStaff(payload, problems)
          payload.logger.info({ msg: 'Plan & billing: daily job', ...result, renewed, reminded })
          return Response.json({
               ok: true,
               ...result,
               renewed,
               reminded,
               problems: problems.length,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Plan & billing: daily job failed' })
          await alertStaff(payload, [{ kind: 'jobFailed', message: problemText(error) }])
          return Response.json({ ok: false }, { status: 500 })
     }
}
