/** What the bill screens send — checked in the server actions (and the cash form). */
import { z } from 'zod'

import { ONLINE_PAY_METHODS, STAFF_PAY_METHODS } from '@/modules/payment-methods/rules'

import { DRAWER_LIMITS } from '../collections/cash-drawers/constants'
import { PAYMENT_LIMITS } from '../collections/payments/constants'
import { CHANGE_MODES } from '../logic/bill'

/**
 * Split payment (decided 2026-12-04): a part paid by KHQR / card / other before the last payment —
 * how much, and its reference (Other: which wallet, required)
 */
export const splitPartSchema = z
     .object({
          method: z.enum(['khqr', 'card', 'other']),
          amount: z.number().positive().max(PAYMENT_LIMITS.received),
          reference: z.string().trim().max(PAYMENT_LIMITS.reference),
     })
     .refine((p) => p.method !== 'other' || p.reference !== '', { path: ['reference'] })

export type SplitPart = z.output<typeof splitPartSchema>

/** The parts already added (none = paid in one go); the last payment pays what is left */
const parts = z.array(splitPartSchema).max(PAYMENT_LIMITS.parts).default([])

/**
 * The cashier's "Confirm": which visit, how — cash handed over (dollars and / or whole Riel, and
 * how the change is given back), or a reference — after any split parts
 */
export const takePaymentSchema = z.discriminatedUnion('method', [
     z.object({
          sessionId: z.number().int().positive(),
          parts,
          method: z.literal('cash'),
          received: z.number().min(0).max(PAYMENT_LIMITS.received),
          receivedKhr: z.number().int().min(0).max(DRAWER_LIMITS.riel).default(0),
          changeIn: z.enum(CHANGE_MODES).default('usd'),
     }),
     z.object({
          sessionId: z.number().int().positive(),
          parts,
          method: z.enum(['khqr', 'card', 'other']),
          reference: z.string().trim().max(PAYMENT_LIMITS.reference),
     }),
])

/** What the payment panel sends to Take payment */
export type TakePaymentInput = z.input<typeof takePaymentSchema>

/** The guest's "Request bill": the table from its QR link */
export const requestBillSchema = z.object({
     org: z.string().min(1).max(80),
     table: z.string().min(1).max(20),
     key: z.string().min(1).max(64),
})

/** The guest's online payment (Module 4): the table's QR link, and this phone's bill link `v` */
export const onlinePaySchema = requestBillSchema.extend({
     v: z.string().max(80).optional(),
     lang: z.string().max(8).optional(),
     /** Pay (guide S08): KHQR or ABA Pay — the same ABA payment, ABA Pay opens ABA Mobile */
     method: z.enum(ONLINE_PAY_METHODS).optional(),
})

/** The guest's bill request (guide S08): a staff member comes to take card or cash */
export const staffPaySchema = requestBillSchema.extend({ method: z.enum(STAFF_PAY_METHODS) })
