'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { checkAbaTransaction } from '@/modules/payment-methods'
import { getCurrentUser } from '@/modules/tenancy'
import { formValues } from '@/shared/lib/validation'

import {
     PLAN_ONLINE_METHODS,
     type PlanOnlineMethod,
     type SavedPlanMethods,
} from '../../logic/pay-methods'
import { loadTokscanBilling, tokscanAbaAccount } from '../../server/tokscan-aba'
import {
     type SubscriptionsErrorCode,
     type SubscriptionsFormState,
     validate,
} from '../../validation/errors'
import { type GatewayField, gatewaySchema } from '../../validation/gateway.schema'

/** tok-scan staff (the `admins` table) only — never a restaurant */
async function staffOnly() {
     const { payload, staff } = await getCurrentUser()
     return staff ? { payload, staff } : null
}

const refresh = () => revalidatePath('/', 'layout')

/**
 * Console → Payment gateways: saves tok-scan's ABA merchant ID, API key (empty = keep the saved
 * one), sandbox / live, and the bank-transfer details. Changing the ABA keys switches online
 * payment off until a new Test connection — restaurants never meet half-set-up keys.
 */
export async function saveGateway(
     _prev: SubscriptionsFormState<GatewayField>,
     formData: FormData,
): Promise<SubscriptionsFormState<GatewayField>> {
     const auth = await staffOnly()
     if (!auth) return { status: 'error', formError: 'staffOnly' }
     const result = validate(gatewaySchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { merchantId, apiKey, sandbox, bankTransfer } = result.data

     const saved = await loadTokscanBilling(auth.payload)
     if (!saved.abaApiKey && !apiKey) {
          return { status: 'error', fieldErrors: { apiKey: 'apiKeyRequired' } }
     }
     const keysChanged =
          saved.abaMerchantId !== merchantId || (saved.abaSandbox ?? true) !== sandbox || !!apiKey
     try {
          await auth.payload.updateGlobal({
               slug: 'tokscan-billing',
               data: {
                    abaMerchantId: merchantId,
                    abaSandbox: sandbox,
                    bankTransfer: bankTransfer || null,
                    ...(apiKey ? { abaApiKey: apiKey } : {}),
                    ...(keysChanged
                         ? { abaActive: false, checkedAt: null, checkOk: null, checkMessage: null }
                         : {}),
               },
               user: auth.staff,
               overrideAccess: false,
          })
     } catch (error) {
          auth.payload.logger.error({ err: error, msg: 'Payment gateways: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     refresh()
     return { status: 'idle' }
}

export type GatewayTestResult = { ok: boolean; message: string }

/** ABA's answer means the keys were refused (wrong merchant, key or domain) */
const REFUSED = /hash|merchant|domain|unauthori[sz]ed|forbidden|invalid key|wrong/i

/**
 * "Test connection": asks ABA about a transaction that doesn't exist, signed with the saved keys.
 * Answered (not refused) = the merchant ID, key and this server's domain are accepted. A failed
 * test switches online payment off.
 */
export async function testGateway(): Promise<GatewayTestResult> {
     const auth = await staffOnly()
     if (!auth) return { ok: false, message: '' }
     const account = await tokscanAbaAccount(auth.payload, { any: true })
     let result: GatewayTestResult
     if (!account) {
          result = {
               ok: false,
               message: 'No merchant ID or API key saved, or the key can’t be read.',
          }
     } else {
          const check = await checkAbaTransaction(account, 'TSCONNECTIONTEST')
          const ok = check.http === 200 && !REFUSED.test(check.message)
          result = { ok, message: `${check.http ?? '—'} · ${check.message}` }
     }
     await auth.payload.updateGlobal({
          slug: 'tokscan-billing',
          data: {
               checkedAt: new Date().toISOString(),
               checkOk: result.ok,
               checkMessage: result.message.slice(0, 300),
               ...(result.ok ? {} : { abaActive: false }),
          },
          user: auth.staff,
          overrideAccess: false,
     })
     refresh()
     return result
}

/** "Restaurants can pay their plan with ABA": on only after a successful Test connection */
export async function setGatewayActive(
     raw: unknown,
): Promise<{ ok: true } | { ok: false; error: SubscriptionsErrorCode }> {
     const auth = await staffOnly()
     if (!auth) return { ok: false, error: 'staffOnly' }
     const on = z.boolean().safeParse(raw)
     if (!on.success) return { ok: false, error: 'generic' }
     if (on.data) {
          const saved = await loadTokscanBilling(auth.payload)
          if (!saved.checkOk) return { ok: false, error: 'testFirst' }
     }
     await auth.payload.updateGlobal({
          slug: 'tokscan-billing',
          data: { abaActive: on.data },
          user: auth.staff,
          overrideAccess: false,
     })
     refresh()
     return { ok: true }
}

const FIELD_OF: Record<PlanOnlineMethod, keyof SavedPlanMethods> = {
     khqr: 'offerKhqr',
     abaPay: 'offerAbaPay',
     cards: 'offerCards',
     autoRenew: 'offerAutoRenew',
}
const methodSchema = z.object({ method: z.enum(PLAN_ONLINE_METHODS), on: z.boolean() })

/**
 * Console → Payment methods: one way to pay on / off for every restaurant (e.g. off while ABA
 * hasn't enabled it on tok-scan's merchant account). Off: hidden on Plan & billing and refused by
 * the server; cards already saved for auto-renew keep renewing.
 */
export async function setGatewayMethod(
     raw: unknown,
): Promise<{ ok: true } | { ok: false; error: SubscriptionsErrorCode }> {
     const auth = await staffOnly()
     if (!auth) return { ok: false, error: 'staffOnly' }
     const parsed = methodSchema.safeParse(raw)
     if (!parsed.success) return { ok: false, error: 'generic' }
     await auth.payload.updateGlobal({
          slug: 'tokscan-billing',
          data: { [FIELD_OF[parsed.data.method]]: parsed.data.on },
          user: auth.staff,
          overrideAccess: false,
     })
     refresh()
     return { ok: true }
}
