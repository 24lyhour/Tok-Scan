/** What the bill screens send — checked in the server actions (and the cash form). */
import { z } from 'zod'

import { PAYMENT_LIMITS } from '../collections/payments/constants'

/** The cashier's "Confirm": which visit, how — cash handed over (USD), or a reference */
export const takePaymentSchema = z.discriminatedUnion('method', [
     z.object({
          sessionId: z.number().int().positive(),
          method: z.literal('cash'),
          received: z.number().min(0).max(PAYMENT_LIMITS.received),
     }),
     z.object({
          sessionId: z.number().int().positive(),
          method: z.enum(['khqr', 'card', 'other']),
          reference: z.string().trim().max(PAYMENT_LIMITS.reference),
     }),
])

/** The guest's "Request bill": the table from its QR link */
export const requestBillSchema = z.object({
     org: z.string().min(1).max(80),
     table: z.string().min(1).max(20),
     key: z.string().min(1).max(64),
})
