/**
 * Console → Payment gateways: tok-scan's own ABA account (where restaurants pay their plan) and
 * the bank-transfer details shown to owners. Shared by the form (browser) and the server action.
 */
import { z } from 'zod'

import { optionalText, requiredText, type SchemaField, switchField } from '@/shared/lib/validation'

import { GATEWAY_LIMITS } from '../collections/plan-invoices/constants'

export const gatewaySchema = z.object({
     merchantId: requiredText(GATEWAY_LIMITS.merchantId).pipe(
          z.string().regex(/^[A-Za-z0-9_-]+$/, 'merchantInvalid'),
     ),
     /** Empty = keep the saved key */
     apiKey: optionalText(GATEWAY_LIMITS.apiKey),
     sandbox: switchField(),
     bankTransfer: optionalText(GATEWAY_LIMITS.bankTransfer),
})

export type GatewayField = SchemaField<typeof gatewaySchema>

/** Field order on screen (the first invalid one gets focus) */
export const GATEWAY_FIELDS: readonly GatewayField[] = [
     'merchantId',
     'apiKey',
     'sandbox',
     'bankTransfer',
]
