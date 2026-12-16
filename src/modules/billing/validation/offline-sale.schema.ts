/** A sale made on the POS with no internet, as the device sends it once the internet is back. */
import { z } from 'zod'

import { ORDER_LIMITS, ORDER_TYPES } from '@/modules/ordering/rules'

import { DRAWER_LIMITS } from '../collections/cash-drawers/constants'
import { PAYMENT_LIMITS } from '../collections/payments/constants'
import { CHANGE_MODES } from '../logic/bill'

/** A dish or choice name as the menu saved it: English, Khmer and Chinese */
const text = z.object({
     en: z.string().trim().min(1).max(200),
     km: z.string().max(200).nullish(),
     zh: z.string().max(200).nullish(),
})

const money = z.number().min(0).max(PAYMENT_LIMITS.received)
const percent = z.number().min(0).max(100).nullable()

export const offlineSaleSchema = z.object({
     // crypto.randomUUID() on the device
     id: z.uuid(),
     outletId: z.number().int().positive(),
     at: z.iso.datetime({ offset: true }),
     type: z.enum(ORDER_TYPES),
     guestTag: z.string().trim().max(ORDER_LIMITS.guestTag),
     note: z.string().trim().max(ORDER_LIMITS.orderNote),
     lines: z
          .array(
               z.object({
                    dish: z.number().int().positive(),
                    name: text,
                    options: z
                         .array(z.object({ group: text, choice: text, priceDelta: z.number() }))
                         .max(ORDER_LIMITS.choices),
                    unitPrice: money,
                    quantity: z.number().int().min(1).max(ORDER_LIMITS.quantity),
                    note: z.string().trim().max(ORDER_LIMITS.lineNote),
               }),
          )
          .min(1)
          .max(ORDER_LIMITS.lines),
     taxes: z.object({ serviceChargePercent: percent, vatPercent: percent }),
     rate: z.number().min(0).max(1_000_000),
     by: z.string().trim().min(1).max(120),
     cash: z.object({
          received: money,
          receivedKhr: z.number().int().min(0).max(DRAWER_LIMITS.riel),
          changeIn: z.enum(CHANGE_MODES),
     }),
})

export type OfflineSaleInput = z.output<typeof offlineSaleSchema>
