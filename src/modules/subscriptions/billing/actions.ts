'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { abaFakeMode, fakeSettle } from '@/modules/payment-methods'
import { getOrgContext } from '@/modules/tenancy'
import { khqrSvg } from '@/modules/tables/rules'
import type { LimitedResource } from '@/modules/core'

import { overLimits, quotePlan } from '../logic/billing'
import type { SubscriptionsErrorCode } from '../validation/errors'
import { planChoiceSchema } from '../validation/plan.schema'
import { usageOf } from './data'
import {
     cancelPlanInvoice,
     createPlanInvoice,
     settlePlanPayment,
     startPlanPayment,
     subscriptionOf,
} from '../server/invoices'

type Fail = {
     ok: false
     error: SubscriptionsErrorCode
     /** overLimit: what to remove first */
     over?: { resource: LimitedResource; used: number; limit: number }[]
}

/** The owner / an admin in their own browser — never a staff device */
async function owner() {
     const ctx = await getOrgContext()
     return ctx.staffMode || !ctx.canSetUp ? null : ctx
}

const invoiceIdSchema = z.coerce.number().int().positive()

/** This restaurant's invoice, or null */
async function ownInvoice(ctx: NonNullable<Awaited<ReturnType<typeof owner>>>, input: unknown) {
     const id = invoiceIdSchema.safeParse(input)
     if (!id.success) return null
     const invoice = await ctx.payload
          .findByID({ collection: 'plan-invoices', id: id.data, depth: 0, overrideAccess: true })
          .catch(() => null)
     const tenant =
          invoice && (typeof invoice.tenant === 'object' ? invoice.tenant?.id : invoice.tenant)
     return invoice && tenant === ctx.organization.id ? invoice : null
}

const refresh = () => revalidatePath('/', 'layout')

/**
 * The owner chooses a plan (monthly / yearly): an invoice for it, priced by the rules
 * (logic/billing.ts). Refused when the restaurant uses more than that plan allows, or while a paid
 * change is booked (it starts first). Any older unpaid invoice is replaced.
 */
export async function choosePlan(input: unknown): Promise<{ ok: true; invoiceId: number } | Fail> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const parsed = planChoiceSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'planInvalid' }
     const { payload, organization } = ctx
     try {
          const now = new Date()
          const org = await payload.findByID({
               collection: 'organizations',
               id: organization.id,
               depth: 0,
               overrideAccess: true,
          })
          const { totalDocs: booked } = await payload.count({
               collection: 'plan-invoices',
               where: {
                    tenant: { equals: org.id },
                    status: { equals: 'paid' },
                    applied: { equals: false },
               },
               overrideAccess: true,
          })
          if (booked) return { ok: false, error: 'booked' }
          const over = overLimits(await usageOf(payload, org.id), parsed.data.plan)
          if (over.length) return { ok: false, error: 'overLimit', over }
          const invoice = await createPlanInvoice(
               payload,
               org.id,
               quotePlan(subscriptionOf(org), parsed.data, now),
               now,
          )
          refresh()
          return { ok: true, invoiceId: invoice.id }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Plan & billing: choosing a plan failed' })
          return { ok: false, error: 'generic' }
     }
}

/** The owner gives up a waiting invoice (chooses nothing, or will choose again) */
export async function cancelPlanChoice(input: unknown): Promise<{ ok: true } | Fail> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const invoice = await ownInvoice(ctx, input)
     if (!invoice || invoice.status !== 'unpaid') return { ok: false, error: 'notUnpaid' }
     // Paid at the bank meanwhile: kept as paid
     if ((await settlePlanPayment(ctx.payload, invoice)) === 'paid') {
          refresh()
          return { ok: true }
     }
     await cancelPlanInvoice(ctx.payload, invoice)
     refresh()
     return { ok: true }
}

/**
 * Pay online: the KHQR of tok-scan's own ABA account for the invoice (any Bakong bank app, or ABA
 * Mobile by its link). The same QR while it is valid.
 */
export async function payPlanOnline(input: unknown): Promise<
     | {
            ok: true
            qrSvg: string
            deeplink: string | null
            expiresAt: string
            amount: number
            number: string
            fake: boolean
       }
     | Fail
> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const invoice = await ownInvoice(ctx, input)
     if (!invoice || invoice.status !== 'unpaid') return { ok: false, error: 'notUnpaid' }
     try {
          const started = await startPlanPayment(ctx.payload, invoice, ctx.organization.name)
          if (!started.ok) return { ok: false, error: started.error }
          return {
               ok: true,
               qrSvg: await khqrSvg(started.qrString),
               deeplink: started.deeplink,
               expiresAt: started.expiresAt,
               amount: invoice.amount,
               number: invoice.number,
               fake: abaFakeMode(),
          }
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Plan & billing: starting ABA failed' })
          return { ok: false, error: 'abaFailed' }
     }
}

/** The waiting screen asks every few seconds: paid yet? (ABA's callback may answer first) */
export async function checkPlanPayment(
     input: unknown,
): Promise<{ ok: true; status: 'paid' | 'unpaid' | 'void' } | Fail> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const invoice = await ownInvoice(ctx, input)
     if (!invoice) return { ok: false, error: 'notUnpaid' }
     const status = await settlePlanPayment(ctx.payload, invoice)
     if (status === 'paid') refresh()
     return { ok: true, status }
}

/** Local testing only (ABA_FAKE=1): "Simulate payment" / "Simulate decline" on the QR */
export async function simulatePlanPayment(
     input: unknown,
     outcome: 'approved' | 'declined',
): Promise<{ ok: true; status: 'paid' | 'unpaid' | 'void' } | Fail> {
     if (!abaFakeMode()) return { ok: false, error: 'generic' }
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const invoice = await ownInvoice(ctx, input)
     if (!invoice?.tranId) return { ok: false, error: 'notUnpaid' }
     fakeSettle(invoice.tranId, outcome === 'approved' ? 'approved' : 'declined')
     return checkPlanPayment(invoice.id)
}
