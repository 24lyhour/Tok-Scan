'use server'

import { revalidatePath } from 'next/cache'

import { getOrgContext } from '@/modules/tenancy'

import type { PaymentMethodsErrorCode } from '../validation/errors'
import { exchangeRateSchema } from '../validation/exchange-rate.schema'

export type ExchangeRateResult =
     { ok: true; rate: number } | { ok: false; error: PaymentMethodsErrorCode }

/**
 * Saves this branch's exchange rate (KHR per 1 USD; decided 2026-12-09: it moves, so it's set
 * here, not only at setup). Only the rate field, so nothing else on the branch is touched. New
 * bills, the POS, the customer display and Riel prices use it from now on; invoices already paid
 * keep the rate they were paid at. Owner / admin only, with the access rules on.
 */
export async function saveExchangeRate(input: unknown): Promise<ExchangeRateResult> {
     const { payload, user, outlet, canSetUp, staffMode } = await getOrgContext()
     if (staffMode || !canSetUp) return { ok: false, error: 'generic' }
     const parsed = exchangeRateSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'rateRange' }

     try {
          await payload.update({
               collection: 'outlets',
               id: outlet.id,
               data: { currency: { ...outlet.currency, exchangeRate: parsed.data.rate } },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Exchange rate: saving failed' })
          return { ok: false, error: 'generic' }
     }

     // Every page showing Riel (POS, bills, menu prices) follows it
     revalidatePath('/', 'layout')
     return { ok: true, rate: parsed.data.rate }
}
