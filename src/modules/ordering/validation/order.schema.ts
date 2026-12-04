/**
 * The guest's "Send order" — what the phone sends. Only ids, quantities, choices and notes: the
 * server finds the dishes and prices itself (never trusts the phone's prices).
 */
import { z } from 'zod'

import { optionalText } from '@/shared/lib/validation'

import { ORDER_LIMITS, ORDER_TYPES } from '../collections/orders/constants'
import { KITCHEN_TARGETS } from '../logic/kitchen'

const index = z.number().int().min(0).max(99)

export const orderLineSchema = z.object({
     dish: z.number().int().positive(),
     quantity: z.number().int().min(1).max(ORDER_LIMITS.quantity),
     /** Picked choices: option group index → choice index (as on the dish) */
     choices: z.array(z.object({ group: index, choice: index })).max(ORDER_LIMITS.choices),
     note: optionalText(ORDER_LIMITS.lineNote),
})

export const placeOrderSchema = z.object({
     /** Which table: the QR code's address parts */
     org: z.string().min(1).max(80),
     table: z.string().min(1).max(20),
     key: z.string().min(1).max(64),
     lines: z.array(orderLineSchema).min(1).max(ORDER_LIMITS.lines),
     note: optionalText(ORDER_LIMITS.orderNote),
})

/**
 * Staff "Send to kitchen" from the POS: which table of their branch (null = no table), and the
 * lines (priced by the server). With no table, `type` says how the guest eats (the New sale tabs,
 * decided 2026-12-04): Takeaway (no service charge) or Dining (eats here, no table chosen).
 */
export const staffOrderSchema = z.object({
     tableId: z.number().int().positive().nullable(),
     type: z.enum(ORDER_TYPES).default('takeaway'),
     /** No table: the guest's name or number ("Dara", "No. 12"), optional */
     guestTag: optionalText(ORDER_LIMITS.guestTag),
     lines: z.array(orderLineSchema).min(1).max(ORDER_LIMITS.lines),
     note: optionalText(ORDER_LIMITS.orderNote),
})

export type OrderLineInput = z.output<typeof orderLineSchema>
export type PlaceOrderInput = z.input<typeof placeOrderSchema>
export type StaffOrderInput = z.input<typeof staffOrderSchema>

/** Staff moving an order: which order, to which status */
export const setStatusSchema = z.object({
     id: z.number().int().positive(),
     status: z.enum([
          'pending',
          'confirmed',
          'preparing',
          'ready',
          'served',
          'completed',
          'cancelled',
     ]),
})

/** Staff "Close table": which visit */
export const closeTableSchema = z.object({ sessionId: z.number().int().positive() })

/** A kitchen display button: which order, and Accept (preparing) / Mark ready / Served / Reject */
export const kitchenStepSchema = z.object({
     id: z.number().int().positive(),
     to: z.enum(KITCHEN_TARGETS),
})
