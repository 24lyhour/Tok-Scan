import 'server-only'

import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

import {
     type AbaStatus,
     chargeAbaCredential,
     checkAbaTransaction,
     laterFlag,
     closeAbaTransaction,
     newAbaTranId,
     paidInFull,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { Organization, PlanAutopay, PlanInvoice } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import type { SelfServePlan } from '../collections/plan-invoices/constants'
import {
     AUTO_RENEW_MAX_FAILURES,
     autoRenewStep,
     type ChargeTarget,
     nextAutoRenewTry,
     quotePlan,
     renewalTarget,
     tokenExpired,
} from '../logic/billing'
import { problemText, type StaffProblem } from '../logic/staff-alert'
import { stopAutopay, tokenOf } from './autopay-store'
import {
     createPlanInvoice,
     nextPeriodOf,
     PLAN_ABA_CALLBACK_PATH,
     recordPlanPayment,
     subscriptionOf,
     unpaidInvoices,
} from './invoices'
import { declinedEmail, expiredCardEmail, ownerLocale } from './reminders'
import { tokscanAbaAccount } from './tokscan-aba'

const db = (payload: Payload) => (payload.db as unknown as PostgresAdapter).drizzle

type Outcome = 'charged' | 'pending' | 'declined' | 'held' | 'stopped' | 'waiting' | 'skipped'

/**
 * Auto-renew (ABA Credentials on File — ABA never charges by itself): the daily job charges each
 * saved card whose month is about to end (logic/billing.ts → autoRenewStep), once a day, and
 * counts the payment only when ABA's check-transaction says approved — like every payment. A
 * declined card is tried again after AUTO_RENEW_RETRY_DAYS, the owner emailed each time. A card
 * whose date has passed is never charged: auto-renew stops and the owner pays it themselves.
 */
export async function chargeDueAutopays(payload: Payload, now = new Date()) {
     const tally: Record<Outcome, number> = {
          charged: 0,
          pending: 0,
          declined: 0,
          held: 0,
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
     // What staff are told (server/staff-alert.ts)
     const problems: StaffProblem[] = []
     if (!docs.length) return { ...tally, problems }
     // Switched off in the console: nothing is charged (the cards stay saved)
     const account = await tokscanAbaAccount(payload)
     if (!account) {
          payload.logger.warn({ msg: 'Plan & billing: auto-renew skipped — ABA is switched off' })
          tally.skipped = docs.length
          problems.push({ kind: 'abaOff', count: docs.length })
          return { ...tally, problems }
     }
     for (const row of docs) {
          try {
               tally[await renewOne(payload, account, row, now, problems)]++
          } catch (error) {
               payload.logger.error({
                    err: error,
                    msg: 'Plan & billing: auto-renew failed',
                    ctid: row.customerId,
               })
               problems.push({
                    kind: 'error',
                    organizationId: relationId(row.tenant) ?? undefined,
                    message: problemText(error),
               })
               tally.skipped++
          }
     }
     return { ...tally, problems }
}

async function renewOne(
     payload: Payload,
     account: NonNullable<Awaited<ReturnType<typeof tokscanAbaAccount>>>,
     row: PlanAutopay,
     now: Date,
     problems: StaffProblem[],
): Promise<Outcome> {
     const organizationId = relationId(row.tenant)
     if (!organizationId) return 'skipped'
     // depth 1: the owner, emailed after a decline
     const org = await payload.findByID({
          collection: 'organizations',
          id: organizationId,
          depth: 1,
          overrideAccess: true,
     })
     const current = subscriptionOf(org)
     const next = await nextPeriodOf(payload, organizationId)
     // The next period is already paid (a change booked): nothing to charge
     if (next?.paid) return 'waiting'
     // What the next period is: the booked change (not paid yet), else this plan again
     const target = renewalTarget(current, next?.invoice ?? null)
     const step = autoRenewStep(
          current,
          target,
          {
               method: row.method,
               plan: row.plan,
               amount: row.amount,
               lastTriedAt: row.lastTriedAt ? new Date(row.lastTriedAt) : null,
               failures: row.failures,
          },
          now,
     )
     if (step === 'stop' || !target) {
          await stopAutopay(payload, row, 'off', 'planChanged')
          return 'stopped'
     }
     if (step === 'wait') return 'waiting'
     // Claimed in ONE statement: two runs at the same moment never charge twice
     const claimed = await db(payload).execute(sql`
          UPDATE plan_autopay SET last_tried_at = ${now.toISOString()}::timestamptz
          WHERE id = ${row.id} AND status = 'active'
               AND last_tried_at IS NOT DISTINCT FROM ${row.lastTriedAt ?? null}::timestamptz
          RETURNING id
     `)
     if (!claimed.rows.length) return 'waiting'

     const invoice = await renewalInvoice(
          payload,
          account,
          organizationId,
          target,
          next?.invoice ?? null,
          now,
     )
     if (!invoice) return 'charged'
     // Yesterday's try may still go through: never charged again (tried tomorrow, counted as a
     // decline so the owner hears of it after 3)
     if (invoice === 'unsure') {
          problems.push({ kind: 'held', organizationId })
          // tok-scan's side, not the card: staff are told, the owner isn't emailed
          await declined(payload, row, 'Previous ABA payment not closed', problems, now, null)
          return 'held'
     }
     // The card's date has passed (decided 2026-12-14): never charged — auto-renew stops, and the
     // owner is emailed once to pay the invoice themselves (or link a new card)
     const expiredOn = tokenExpired(row, now)
     if (expiredOn) {
          await stopAutopay(payload, row, 'failed', 'expired')
          await tellExpired(payload, org, row, invoice, expiredOn, problems)
          return 'stopped'
     }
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
               // A linked card follows the plan: it now renews the plan it just paid for
               data: {
                    failures: 0,
                    lastChargedAt: now.toISOString(),
                    lastError: null,
                    plan: target.plan,
                    amount: target.amount,
               },
               depth: 0,
               overrideAccess: true,
          })
          return 'charged'
     }
     // Taken by ABA but not confirmed yet: its callback (or tomorrow's run) settles it
     if (charge.sent && (check.status === 'pending' || check.status === 'unknown')) return 'pending'
     return declined(payload, row, check.message || charge.message, problems, now, {
          org,
          amount: invoice.amount,
          plan: target.plan,
     })
}

/**
 * A try that didn't pay: counted, and the owner emailed (`tell`) — tried again after
 * AUTO_RENEW_RETRY_DAYS, stopped after AUTO_RENEW_MAX_FAILURES (the owner pays the invoice)
 */
async function declined(
     payload: Payload,
     row: PlanAutopay,
     message: string,
     problems: StaffProblem[],
     now: Date,
     tell: { org: Organization; amount: number; plan: SelfServePlan } | null,
): Promise<Outcome> {
     const failures = (row.failures ?? 0) + 1
     const error = message.slice(0, 200)
     await payload.update({
          collection: 'plan-autopay',
          id: row.id,
          data: { failures, lastError: error },
          depth: 0,
          overrideAccess: true,
     })
     const stopped = failures >= AUTO_RENEW_MAX_FAILURES
     if (stopped) {
          await stopAutopay(payload, row, 'failed', 'declined')
          problems.push({ kind: 'stopped', organizationId: relationId(row.tenant) ?? undefined })
     }
     if (tell) {
          const organizationId = tell.org.id
          try {
               const to =
                    typeof tell.org.owner === 'object' && tell.org.owner
                         ? tell.org.owner.email
                         : null
               if (to) {
                    const email = declinedEmail({
                         locale: ownerLocale(tell.org),
                         origin: await getPublicOrigin(),
                         restaurant: tell.org.name,
                         row: { ...row, plan: tell.plan, amount: tell.amount },
                         error,
                         failures,
                         nextTry: stopped ? null : nextAutoRenewTry({ failures, lastTriedAt: now }),
                    })
                    await payload.sendEmail({ to, subject: email.subject, html: email.html })
               }
          } catch (err) {
               payload.logger.error({ err, msg: 'Plan & billing: decline email failed' })
               problems.push({ kind: 'emailFailed', organizationId, message: problemText(err) })
          }
     }
     payload.logger.warn({
          msg: 'Plan & billing: auto-renew declined',
          ctid: row.customerId,
          failures,
          message,
     })
     return 'declined'
}

/** The card had expired when the renewal was due: the owner pays this invoice themselves */
async function tellExpired(
     payload: Payload,
     org: Organization,
     row: PlanAutopay,
     invoice: PlanInvoice,
     expiredOn: Date,
     problems: StaffProblem[],
) {
     try {
          const to = typeof org.owner === 'object' && org.owner ? org.owner.email : null
          if (!to) return
          const email = expiredCardEmail({
               locale: ownerLocale(org),
               origin: await getPublicOrigin(),
               restaurant: org.name,
               row: { ...row, plan: invoice.plan, amount: invoice.amount },
               expiredOn,
               until: subscriptionOf(org).paidUntil,
          })
          await payload.sendEmail({ to, subject: email.subject, html: email.html })
     } catch (err) {
          payload.logger.error({ err, msg: 'Plan & billing: card-expired email failed' })
          problems.push({ kind: 'emailFailed', organizationId: org.id, message: problemText(err) })
     }
}

/**
 * The next period's invoice: the booked change (not paid yet), else the one already waiting (a try
 * that failed yesterday), else a new renewal at the monthly price. Null when the waiting one turned
 * out paid. 'unsure' when its last ABA payment might still go through — charging again could take
 * the money twice (audit 2026-12-14): it is charged again only once ABA says that payment failed,
 * or has closed it.
 */
async function renewalInvoice(
     payload: Payload,
     account: NonNullable<Awaited<ReturnType<typeof tokscanAbaAccount>>>,
     organizationId: number,
     target: ChargeTarget,
     booked: PlanInvoice | null,
     now: Date,
): Promise<PlanInvoice | 'unsure' | null> {
     const waiting =
          booked ??
          (await unpaidInvoices(payload, organizationId)).find(
               (i) =>
                    i.plan === target.plan &&
                    i.period === 'month' &&
                    (i.kind === 'renewal' || i.kind === 'new') &&
                    Math.abs(i.amount - target.amount) < 0.005,
          )
     if (waiting) {
          if (!waiting.tranId) return waiting
          const check = await checkAbaTransaction(account, waiting.tranId, now)
          if (paidInFull(check, waiting.amount)) {
               await recordPlanPayment(
                    payload,
                    waiting.id,
                    { via: 'aba', reference: `Auto-renew · ABA ${check.apv ?? waiting.tranId}` },
                    now,
               )
               return null
          }
          if (againAfter(check.status, await closedIfOpen(account, waiting.tranId, check.status)))
               return waiting
          payload.logger.error({
               msg: 'Plan & billing: auto-renew held — previous ABA payment not closed',
               tranId: waiting.tranId,
               status: check.status,
          })
          return 'unsure'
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
          quotePlan(subscriptionOf(org), { plan: target.plan, period: 'month' }, now),
          now,
     )
}

/** A payment ABA hasn't finished (or couldn't be asked about) is closed first; true when closed */
const closedIfOpen = (
     account: NonNullable<Awaited<ReturnType<typeof tokscanAbaAccount>>>,
     tranId: string,
     status: AbaStatus,
) =>
     status === 'pending' || status === 'unknown'
          ? closeAbaTransaction(account, tranId)
          : Promise.resolve(false)

/**
 * May the waiting invoice be charged again? Only when its last payment failed at ABA (declined,
 * cancelled) or ABA closed it. Never after approved (another amount: tok-scan checks it) or refunded.
 */
const againAfter = (status: AbaStatus, closed: boolean) =>
     status === 'declined' || status === 'cancelled' || closed
