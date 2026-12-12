import 'server-only'

import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

import {
     chargeAbaCredential,
     checkAbaTransaction,
     laterFlag,
     closeAbaTransaction,
     newAbaTranId,
     paidInFull,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { PlanAutopay, PlanInvoice } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { AUTO_RENEW_MAX_FAILURES, autoRenewStep, quotePlan } from '../logic/billing'
import { stopAutopay, tokenOf } from './autopay-store'
import {
     createPlanInvoice,
     PLAN_ABA_CALLBACK_PATH,
     recordPlanPayment,
     settlePlanPayment,
     subscriptionOf,
     unpaidInvoices,
} from './invoices'
import { tokscanAbaAccount } from './tokscan-aba'

const db = (payload: Payload) => (payload.db as unknown as PostgresAdapter).drizzle

type Outcome = 'charged' | 'pending' | 'declined' | 'stopped' | 'waiting' | 'skipped'

/**
 * Auto-renew (ABA Credentials on File — ABA never charges by itself): the daily job charges each
 * saved card whose month is about to end (logic/billing.ts → autoRenewStep), once a day, and
 * counts the payment only when ABA's check-transaction says approved — like every payment.
 */
export async function chargeDueAutopays(payload: Payload, now = new Date()) {
     const tally: Record<Outcome, number> = {
          charged: 0,
          pending: 0,
          declined: 0,
          stopped: 0,
          waiting: 0,
          skipped: 0,
     }
     const { docs } = await payload.find({
          collection: 'plan-autopay',
          where: { status: { equals: 'active' } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
          showHiddenFields: true,
     })
     if (!docs.length) return tally
     // Switched off in the console: nothing is charged (the cards stay saved)
     const account = await tokscanAbaAccount(payload)
     if (!account) {
          payload.logger.warn({ msg: 'Plan & billing: auto-renew skipped — ABA is switched off' })
          tally.skipped = docs.length
          return tally
     }
     for (const row of docs) {
          try {
               tally[await renewOne(payload, account, row, now)]++
          } catch (error) {
               payload.logger.error({
                    err: error,
                    msg: 'Plan & billing: auto-renew failed',
                    ctid: row.customerId,
               })
               tally.skipped++
          }
     }
     return tally
}

async function renewOne(
     payload: Payload,
     account: NonNullable<Awaited<ReturnType<typeof tokscanAbaAccount>>>,
     row: PlanAutopay,
     now: Date,
): Promise<Outcome> {
     const organizationId = relationId(row.tenant)
     if (!organizationId) return 'skipped'
     const org = await payload.findByID({
          collection: 'organizations',
          id: organizationId,
          depth: 0,
          overrideAccess: true,
     })
     const current = subscriptionOf(org)
     const step = autoRenewStep(
          current,
          {
               plan: row.plan,
               amount: row.amount,
               lastTriedAt: row.lastTriedAt ? new Date(row.lastTriedAt) : null,
          },
          now,
     )
     if (step === 'stop') {
          await stopAutopay(payload, row, 'off', 'planChanged')
          return 'stopped'
     }
     if (step === 'wait') return 'waiting'
     // The next period is already paid (a change booked): nothing to charge
     const { totalDocs: booked } = await payload.count({
          collection: 'plan-invoices',
          where: {
               tenant: { equals: organizationId },
               status: { equals: 'paid' },
               applied: { equals: false },
          },
          overrideAccess: true,
     })
     if (booked) return 'waiting'
     // Claimed in ONE statement: two runs at the same moment never charge twice
     const claimed = await db(payload).execute(sql`
          UPDATE plan_autopay SET last_tried_at = ${now.toISOString()}::timestamptz
          WHERE id = ${row.id} AND status = 'active'
               AND last_tried_at IS NOT DISTINCT FROM ${row.lastTriedAt ?? null}::timestamptz
          RETURNING id
     `)
     if (!claimed.rows.length) return 'waiting'

     const invoice = await renewalInvoice(payload, organizationId, row, now)
     if (!invoice) return 'charged'
     const pwt = tokenOf(row)
     if (!pwt) {
          await stopAutopay(payload, row, 'failed', 'declined')
          return 'stopped'
     }
     const tranId = newAbaTranId()
     await payload.update({
          collection: 'plan-invoices',
          id: invoice.id,
          data: { tranId, qrString: null, deeplink: null, payExpiresAt: null },
          depth: 0,
          overrideAccess: true,
     })
     const charge = await chargeAbaCredential(
          account,
          {
               tranId,
               ctid: row.customerId,
               pwt,
               amountUsd: invoice.amount,
               callbackUrl: new URL(PLAN_ABA_CALLBACK_PATH, await getPublicOrigin()).toString(),
               // Fixed monthly (saved with a payment) or flexible (linked)
               tokenFlag: laterFlag(row.method),
          },
          now,
     )
     const check = await checkAbaTransaction(account, tranId, now)
     if (paidInFull(check, invoice.amount)) {
          await recordPlanPayment(
               payload,
               invoice.id,
               { via: 'aba', reference: `Auto-renew · ABA ${check.apv ?? tranId}` },
               now,
          )
          await payload.update({
               collection: 'plan-autopay',
               id: row.id,
               data: { failures: 0, lastChargedAt: now.toISOString(), lastError: null },
               depth: 0,
               overrideAccess: true,
          })
          return 'charged'
     }
     // Taken by ABA but not confirmed yet: its callback (or tomorrow's run) settles it
     if (charge.sent && (check.status === 'pending' || check.status === 'unknown')) return 'pending'
     const failures = (row.failures ?? 0) + 1
     await payload.update({
          collection: 'plan-autopay',
          id: row.id,
          data: { failures, lastError: (check.message || charge.message).slice(0, 200) },
          depth: 0,
          overrideAccess: true,
     })
     if (failures >= AUTO_RENEW_MAX_FAILURES) await stopAutopay(payload, row, 'failed', 'declined')
     payload.logger.warn({
          msg: 'Plan & billing: auto-renew declined',
          ctid: row.customerId,
          failures,
     })
     return 'declined'
}

/**
 * The month's renewal invoice: the one already waiting (a try that failed yesterday — asked of ABA
 * first, it may have gone through since), or a new one at the saved monthly price. Null when it
 * turned out paid.
 */
async function renewalInvoice(
     payload: Payload,
     organizationId: number,
     row: PlanAutopay,
     now: Date,
): Promise<PlanInvoice | null> {
     const waiting = (await unpaidInvoices(payload, organizationId)).find(
          (i) =>
               i.plan === row.plan &&
               i.period === 'month' &&
               (i.kind === 'renewal' || i.kind === 'new') &&
               Math.abs(i.amount - row.amount) < 0.005,
     )
     if (waiting) {
          if ((await settlePlanPayment(payload, waiting, now)) === 'paid') return null
          const account = await tokscanAbaAccount(payload, { any: true })
          if (account && waiting.tranId) await closeAbaTransaction(account, waiting.tranId)
          return waiting
     }
     const org = await payload.findByID({
          collection: 'organizations',
          id: organizationId,
          depth: 0,
          overrideAccess: true,
     })
     return createPlanInvoice(
          payload,
          organizationId,
          quotePlan(subscriptionOf(org), { plan: row.plan, period: 'month' }, now),
          now,
     )
}
