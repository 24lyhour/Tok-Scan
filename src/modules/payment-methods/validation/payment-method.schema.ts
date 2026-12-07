/** Settings → Payments → ABA PayWay — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { optionalText, requiredText, type SchemaField, switchField } from '@/shared/lib/validation'

import { PAYMENT_METHOD_LIMITS } from '../collections/payment-methods/constants'

export const abaPaywaySchema = z.object({
     merchantId: requiredText(PAYMENT_METHOD_LIMITS.merchantId).pipe(
          z.string().regex(/^[A-Za-z0-9_-]+$/, 'merchantInvalid'),
     ),
     /** Empty = keep the saved key */
     apiKey: optionalText(PAYMENT_METHOD_LIMITS.apiKey),
     sandbox: switchField(),
})

export type AbaPaywayField = SchemaField<typeof abaPaywaySchema>
export type AbaPaywayInput = z.output<typeof abaPaywaySchema>

/** Field order on screen (the first invalid one gets focus) */
export const ABA_PAYWAY_FIELDS: readonly AbaPaywayField[] = ['merchantId', 'apiKey', 'sandbox']
