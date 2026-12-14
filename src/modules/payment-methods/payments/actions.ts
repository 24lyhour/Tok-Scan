'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { checkAbaTransaction, loadAbaAccount } from '../server/aba-payway'
import {
     type PaymentMethodsErrorCode,
     type PaymentMethodsFormState,
     validate,
} from '../validation/errors'
import { type AbaPaywayField, abaPaywaySchema } from '../validation/payment-method.schema'

const ABA = { provider: { equals: 'aba_payway' as const } }

/** The ABA PayWay row of this restaurant, as the signed-in owner / admin (access rules on) */
async function findRow() {
     const ctx = await getWritableOrgContext()
     const { docs } = await ctx.payload.find({
          collection: 'payment-methods',
          where: { tenant: { equals: ctx.organization.id }, ...ABA },
          limit: 1,
          depth: 0,
          user: ctx.user,
          overrideAccess: false,
     })
     return { ctx, row: docs[0] ?? null }
}

/**
 * Settings → Payments → ABA PayWay: save the merchant ID, the API key (empty = keep the saved
 * one) and sandbox / live. Changing them turns online payment off until a new Test connection —
 * guests never meet half-set-up keys. Owner / admin only.
 */
export async function saveAbaPayway(
     _prev: PaymentMethodsFormState<AbaPaywayField>,
     formData: FormData,
): Promise<PaymentMethodsFormState<AbaPaywayField>> {
     const { ctx, row } = await findRow()
     if (!ctx.canSetUp) return { status: 'error', formError: 'generic' }
     const result = validate(abaPaywaySchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { merchantId, apiKey, sandbox } = result.data
     if (!row && !apiKey) return { status: 'error', fieldErrors: { apiKey: 'apiKeyRequired' } }
     const changed =
          !row || row.merchantId !== merchantId || (row.sandbox ?? true) !== sandbox || !!apiKey
     const data = {
          merchantId,
          sandbox,
          ...(apiKey ? { apiKey } : {}),
          ...(changed ? { active: false, checkedAt: null, checkOk: null, checkMessage: null } : {}),
     }
     try {
          if (row) {
               await ctx.payload.update({
                    collection: 'payment-methods',
                    id: row.id,
                    data,
                    user: ctx.user,
                    overrideAccess: false,
               })
          } else {
               await ctx.payload.create({
                    collection: 'payment-methods',
                    data: {
                         ...data,
                         apiKey,
                         provider: 'aba_payway',
                         tenant: ctx.organization.id,
                    },
                    user: ctx.user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Payments: saving ABA PayWay failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.settingsPayments)
     return { status: 'idle' }
}

export type AbaTestResult = { ok: boolean; message: string }

/** ABA's answer means the keys were refused (wrong merchant, key or domain) */
const REFUSED = /hash|merchant|domain|unauthori[sz]ed|forbidden|invalid key|wrong/i

/**
 * "Test connection": asks ABA about a transaction that doesn't exist, signed with the saved
 * keys. Answered (not refused) = the merchant ID, key and this server's domain are accepted.
 * The result is saved and shown. Owner / admin only.
 */
export async function testAbaPayway(): Promise<AbaTestResult> {
     const { ctx, row } = await findRow()
     if (!ctx.canSetUp || !row) return { ok: false, message: '' }
     const account = await loadAbaAccount(ctx.payload, ctx.organization.id, { any: true })
     let result: AbaTestResult
     if (!account) {
          result = { ok: false, message: 'The saved API key can’t be read — enter it again.' }
     } else {
          const check = await checkAbaTransaction(account, 'TSCONNECTIONTEST')
          const ok = check.http === 200 && !REFUSED.test(check.message)
          result = { ok, message: `${check.http ?? '—'} · ${check.message}` }
     }
     await ctx.payload.update({
          collection: 'payment-methods',
          id: row.id,
          data: {
               checkedAt: new Date().toISOString(),
               checkOk: result.ok,
               checkMessage: result.message.slice(0, 300),
               ...(result.ok ? {} : { active: false }),
          },
          user: ctx.user,
          overrideAccess: false,
     })
     revalidatePath(APP_ROUTES.settingsPayments)
     return result
}

export type AbaSwitchResult = { ok: true } | { ok: false; error: PaymentMethodsErrorCode }

/** "Guests can pay with ABA" on / off — on only after a successful Test connection */
export async function setAbaActive(raw: unknown): Promise<AbaSwitchResult> {
     const on = z.boolean().safeParse(raw)
     const { ctx, row } = await findRow()
     if (!ctx.canSetUp || !row || !on.success) return { ok: false, error: 'generic' }
     if (on.data && !row.checkOk) return { ok: false, error: 'testFirst' }
     try {
          await ctx.payload.update({
               collection: 'payment-methods',
               id: row.id,
               data: { active: on.data },
               user: ctx.user,
               overrideAccess: false,
          })
     } catch {
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.settingsPayments)
     return { ok: true }
}
