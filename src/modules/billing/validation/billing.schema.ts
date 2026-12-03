/** What the bill screens send — checked in the server actions (and the cash form). */
import { z } from 'zod'

import { PAYMENT_LIMITS } from '../collections/payments/constants'

/** The cashier's "Confirm cash": which visit, and the cash the guest handed over (USD) */
export const takeCashSchema = z.object({
     sessionId: z.number().int().positive(),
     received: z.number().min(0).max(PAYMENT_LIMITS.received),
})

/** The guest's "Request bill": the table from its QR link */
export const requestBillSchema = z.object({
     org: z.string().min(1).max(80),
     table: z.string().min(1).max(20),
     key: z.string().min(1).max(64),
})
