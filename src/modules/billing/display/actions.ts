'use server'

import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { type DisplayFeed, isTillCode } from '@/shared/lib/customer-feed'

import { type CustomerDisplayState, loadCustomerDisplay, saveDisplayFeed } from './data'

const money = z.number().finite().min(-1_000_000).max(1_000_000)
const totals = z.object({
     subtotal: money,
     discount: money,
     serviceCharge: money,
     vat: money,
     total: money,
})
/** What a POS may send: text only (shown as text), bounded */
const feedSchema = z.object({
     outlet: z.number().int().positive(),
     till: z.string().refine(isTillCode),
     title: z.string().max(120),
     rate: z.number().finite().min(0).max(1_000_000),
     lines: z
          .array(
               z.object({
                    name: z.string().max(200),
                    options: z.array(z.string().max(200)).max(30),
                    note: z.string().max(300).optional(),
                    quantity: z.number().int().min(0).max(10_000),
                    amount: money,
               }),
          )
          .max(300),
     totals: totals.nullable(),
     paid: z.object({ total: money }).nullable(),
     paying: z.string().max(64).nullable(),
     payment: z
          .object({
               method: z.enum(['cash', 'khqr', 'card', 'other']),
               total: money,
               parts: z
                    .array(z.object({ method: z.enum(['khqr', 'card', 'other']), amount: money }))
                    .max(20),
               due: money,
               received: z
                    .object({ usd: money, khr: z.number().finite().min(0).max(1e9) })
                    .nullable(),
               change: z
                    .object({ usd: money, khr: z.number().finite().min(0).max(1e9) })
                    .nullable(),
               changeIn: z.enum(['mixed', 'usd', 'khr']).optional(),
               changeWorth: money.optional(),
          })
          .nullable()
          .optional(),
     at: z.number().int().positive(),
}) satisfies z.ZodType<DisplayFeed>

/**
 * The POS saves its till's feed for a customer display on another device (the owner, or staff who
 * may take payments, at this branch). Nothing for anyone else.
 */
export async function saveCustomerDisplay(input: DisplayFeed): Promise<void> {
     const parsed = feedSchema.safeParse(input)
     if (!parsed.success) return
     const { payload, organization, outlet, can } = await getWritableOrgContext()
     if (!can.processPayments || parsed.data.outlet !== outlet.id) return
     await saveDisplayFeed(
          payload,
          { organizationId: organization.id, outletId: outlet.id },
          parsed.data,
     )
}

/**
 * The customer display asks every two seconds what to show (the owner, or staff who may take
 * payments, on this branch's device). Nothing for anyone else.
 */
export async function pollCustomerDisplay(till: string | null): Promise<CustomerDisplayState> {
     const { payload, organization, outlet, can } = await getWritableOrgContext()
     if (!can.processPayments) return { feed: null, payment: null }
     return loadCustomerDisplay(payload, {
          organizationId: organization.id,
          outletId: outlet.id,
          till: isTillCode(till) ? till : null,
     })
}
