'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import {
     abaCtid,
     abaFakeMode,
     type AbaWebCheckout,
     fakeSettle,
     fakeToken,
} from '@/modules/payment-methods'
import { getOrgContext } from '@/modules/tenancy'
import { khqrSvg } from '@/modules/tables/rules'
import type { LimitedResource } from '@/modules/core'

import {
     abandonedLink,
     isBookedChange,
     overLimits,
     prepaidTooMuch,
     quotePlan,
} from '../logic/billing'
import { anyOnlineMethod, linkMethodsOf, methodAllows } from '../logic/pay-methods'
import type { SubscriptionsErrorCode } from '../validation/errors'
import { planChoiceSchema } from '../validation/plan.schema'
import { usageOf } from './data'
import { startAutoRenewLink } from '../server/autopay-link'
import { autopayOf, fetchLinkedToken, saveCardToken, stopAutopay } from '../server/autopay-store'
import {
     cancelPlanInvoice,
     createPlanInvoice,
     nextPeriodOf,
     payerOf,
     settlePlanPayment,
     startPlanCardPayment,
     startPlanPayment,
     subscriptionOf,
} from '../server/invoices'
import { tokscanPlanMethods } from '../server/tokscan-aba'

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
 * Refused when tok-scan switched that way to pay off (console → Payment methods) — a page opened
 * before the switch still offers it. Nothing online at all: 'abaOff' (pay by bank transfer).
 */
async function methodRefused(
     payload: Parameters<typeof tokscanPlanMethods>[0],
     via: 'khqr' | 'abaPay' | 'card' | 'linkCard' | 'linkAccount',
     autoRenew = false,
): Promise<SubscriptionsErrorCode | null> {
     const methods = await tokscanPlanMethods(payload)
     if (!anyOnlineMethod(methods)) return 'abaOff'
     const allowed =
          via === 'linkCard' || via === 'linkAccount'
               ? linkMethodsOf(methods)[via]
               : methodAllows(methods, via, autoRenew)
     return allowed ? null : 'methodOff'
}

/**
 * The owner chooses a plan (monthly / yearly): an invoice for it, priced by the rules
 * (logic/billing.ts). A smaller plan or monthly ↔ yearly is BOOKED (`booked`): nothing to pay
 * today, paid when it starts; choosing again replaces it. Any older unpaid invoice is replaced.
 * Refused when the restaurant uses more than that plan allows; when the next period is already
 * paid: that same plan again ('booked'), or one cheaper than what was paid ('prepaidMore').
 */
export async function choosePlan(
     input: unknown,
): Promise<{ ok: true; invoiceId: number; booked: boolean } | Fail> {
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
          // The next period already paid (an older booked change): its amount is credit
          const next = await nextPeriodOf(payload, org.id)
          const prepaid = next?.paid ? next.invoice : null
          if (prepaid && prepaid.plan === parsed.data.plan && prepaid.period === parsed.data.period)
               return { ok: false, error: 'booked' }
          const over = overLimits(await usageOf(payload, org.id), parsed.data.plan)
          if (over.length) return { ok: false, error: 'overLimit', over }
          const quote = quotePlan(subscriptionOf(org), parsed.data, now, prepaid)
          if (prepaidTooMuch(quote)) return { ok: false, error: 'prepaidMore' }
          const invoice = await createPlanInvoice(payload, org.id, quote, now)
          refresh()
          return { ok: true, invoiceId: invoice.id, booked: isBookedChange(quote) }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Plan & billing: choosing a plan failed' })
          return { ok: false, error: 'generic' }
     }
}

/**
 * The owner gives up a waiting invoice (chooses nothing, or will choose again) — also "Cancel
 * change" / "Keep <plan>" on a booked change not paid yet: the current plan simply continues
 */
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
     const refused = await methodRefused(ctx.payload, 'khqr')
     if (refused) return { ok: false, error: refused }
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

const cardSchema = z.object({
     invoiceId: invoiceIdSchema,
     autoRenew: z.boolean().default(false),
     /** ABA's card window, or ABA PAY */
     via: z.enum(['card', 'abaPay']).default('card'),
})

/**
 * Pay by card: ABA's own window (its card form), opened by the owner's browser with the fields
 * signed here. `autoRenew` (monthly plans): the card is also saved at ABA and the plan renews
 * itself each month. `web` null: the local fake bank (no window — Simulate payment instead).
 */
export async function payPlanByCard(
     input: unknown,
): Promise<{ ok: true; web: AbaWebCheckout | null; expiresAt: string; fake: boolean } | Fail> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const parsed = cardSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'generic' }
     const invoice = await ownInvoice(ctx, parsed.data.invoiceId)
     if (!invoice || invoice.status !== 'unpaid') return { ok: false, error: 'notUnpaid' }
     const refused = await methodRefused(ctx.payload, parsed.data.via, parsed.data.autoRenew)
     if (refused) return { ok: false, error: refused }
     try {
          const started = await startPlanCardPayment(ctx.payload, invoice, ctx.organization.name, {
               autoRenew: parsed.data.autoRenew,
               via: parsed.data.via,
               // ABA's payer: the owner's own account (ABA's flow asks nothing before the card)
               payer: payerOf(ctx.user),
          })
          if (!started.ok) return { ok: false, error: started.error }
          return { ok: true, web: started.web, expiresAt: started.expiresAt, fake: abaFakeMode() }
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Plan & billing: starting card failed' })
          return { ok: false, error: 'abaFailed' }
     }
}

/**
 * The owner turns auto-renew off (or puts away one stopped after declines): the card is removed at
 * ABA; the plan runs to its end
 */
export async function stopAutoRenew(): Promise<{ ok: true } | Fail> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const row = await autopayOf(ctx.payload, ctx.organization.id)
     if (row && row.status !== 'off')
          // Stopped after declines: only put away (why it stopped is kept)
          await stopAutopay(
               ctx.payload,
               row,
               'off',
               row.status === 'failed' ? (row.stopped ?? 'declined') : 'owner',
          )
     refresh()
     return { ok: true }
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
const testCardSchema = z
     .object({
          type: z.enum(['Visa', 'Mastercard', 'UnionPay', 'JCB', 'ABA ACCOUNT']),
          last4: z.string().regex(/^\d{4}$/),
     })
     .optional()

export async function simulatePlanPayment(
     input: unknown,
     outcome: 'approved' | 'declined',
     /** The fake card page's test card: its type and last 4 digits only (never the number) */
     testCard?: unknown,
): Promise<{ ok: true; status: 'paid' | 'unpaid' | 'void' } | Fail> {
     if (!abaFakeMode()) return { ok: false, error: 'generic' }
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const invoice = await ownInvoice(ctx, input)
     if (!invoice?.tranId) return { ok: false, error: 'notUnpaid' }
     fakeSettle(invoice.tranId, outcome === 'approved' ? 'approved' : 'declined')
     // A card being saved for auto-renew: the token ABA would post (a test Visa ending 4242)
     const ctid = abaCtid(ctx.organization.id)
     const saving = await autopayOf(ctx.payload, ctx.organization.id)
     if (outcome === 'approved' && saving?.status === 'pending' && saving.tranId === invoice.tranId)
          await saveCardToken(ctx.payload, {
               ...fakeToken(ctid),
               ...(testCardSchema.safeParse(testCard).data ?? {}),
          })
     return checkPlanPayment(invoice.id)
}

/**
 * "Set up auto-renew" without paying now: link a card (ABA's card page) or an ABA account (ABA's
 * QR / ABA Mobile). Refused while auto-renew is on (turn it off first).
 */
const linkSchema = z.object({ method: z.enum(['linkCard', 'linkAccount']) })

export async function linkAutoRenew(input: unknown): Promise<
     | { ok: true; method: 'linkCard'; web: AbaWebCheckout | null; fake: boolean }
     | {
            ok: true
            method: 'linkAccount'
            qrSvg: string
            deeplink: string
            expiresAt: string
            fake: boolean
       }
     | Fail
> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const parsed = linkSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'generic' }
     const row = await autopayOf(ctx.payload, ctx.organization.id)
     if (row?.status === 'active') return { ok: false, error: 'autoRenewOn' }
     const refused = await methodRefused(ctx.payload, parsed.data.method)
     if (refused) return { ok: false, error: refused }
     try {
          const started = await startAutoRenewLink(
               ctx.payload,
               ctx.organization,
               parsed.data.method,
          )
          if (!started.ok) return { ok: false, error: started.error }
          const fake = abaFakeMode()
          if (started.method === 'linkCard') return { ...started, fake }
          return {
               ok: true,
               method: 'linkAccount',
               qrSvg: started.qrString ? await khqrSvg(started.qrString) : '',
               deeplink: started.deeplink,
               expiresAt: started.expiresAt,
               fake,
          }
     } catch (error) {
          ctx.payload.logger.error({
               err: error,
               msg: 'Plan & billing: link for auto-renew failed',
          })
          return { ok: false, error: 'abaFailed' }
     }
}

/**
 * The page waiting for a link asks every few seconds: saved yet? ABA's callback usually answers
 * first; else ABA is asked (Get token details).
 */
export async function checkAutoRenewLink(): Promise<
     { ok: true; status: 'pending' | 'active' | 'notSaved' | 'none' } | Fail
> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     let row = await autopayOf(ctx.payload, ctx.organization.id)
     if (row?.status === 'pending') {
          await fetchLinkedToken(ctx.payload, row)
          row = await autopayOf(ctx.payload, ctx.organization.id)
     }
     // Still no token after the link's time (ABA refused on its page, QR ran out): stop waiting
     const status =
          row?.status === 'active'
               ? 'active'
               : row?.status === 'pending'
                 ? abandonedLink(row, new Date())
                      ? 'notSaved'
                      : 'pending'
                 : 'none'
     if (status !== 'pending') refresh()
     return { ok: true, status }
}

/**
 * The owner closes the link window (or "Stop linking") before ABA saved anything: the waiting link
 * is dropped, so auto-renew never shows as on without a card. ABA is asked once first — a card or
 * ABA account saved in that moment is kept (`active`).
 */
export async function cancelAutoRenewLink(): Promise<
     { ok: true; status: 'active' | 'none' } | Fail
> {
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     let row = await autopayOf(ctx.payload, ctx.organization.id)
     if (row?.status === 'pending' && row.method !== 'subscription') {
          await fetchLinkedToken(ctx.payload, row)
          row = await autopayOf(ctx.payload, ctx.organization.id)
          if (row?.status === 'pending') await stopAutopay(ctx.payload, row, 'off', 'owner')
     }
     refresh()
     return { ok: true, status: row?.status === 'active' ? 'active' : 'none' }
}

/**
 * Local testing only (ABA_FAKE=1): the pretend card page / ABA Mobile answers for ABA — approved
 * saves a test token (the card's type + last 4, or an ABA account), declined drops the link
 */
export async function simulateAutoRenewLink(
     outcome: 'approved' | 'declined',
     testCard?: unknown,
): Promise<{ ok: true; status: 'pending' | 'active' | 'notSaved' | 'none' } | Fail> {
     if (!abaFakeMode()) return { ok: false, error: 'generic' }
     const ctx = await owner()
     if (!ctx) return { ok: false, error: 'forbidden' }
     const row = await autopayOf(ctx.payload, ctx.organization.id)
     if (row?.status !== 'pending' || row.method === 'subscription')
          return { ok: false, error: 'generic' }
     if (outcome === 'declined') {
          await stopAutopay(ctx.payload, row, 'off', 'declined')
          return { ok: true, status: 'none' }
     }
     const account = row.method === 'linkAccount' ? { type: 'ABA ACCOUNT', last4: '2222' } : {}
     await saveCardToken(ctx.payload, {
          ...fakeToken(row.customerId),
          ...account,
          ...(testCardSchema.safeParse(testCard).data ?? {}),
     })
     return checkAutoRenewLink()
}
