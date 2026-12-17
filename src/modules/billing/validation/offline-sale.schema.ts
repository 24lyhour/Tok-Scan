/**
 * A sale, a table or a My shift tap made on the POS with no internet, as the device sends it once
 * the internet is back.
 */
import { z } from 'zod'

import { ORDER_LIMITS, ORDER_TYPES } from '@/modules/ordering/rules'

import { DRAWER_LIMITS } from '../collections/cash-drawers/constants'
import {
     CASH_CURRENCIES,
     MOVEMENT_KINDS,
     MOVEMENT_LIMITS,
} from '../collections/cash-movements/constants'
import { DISCOUNT_LIMITS } from '../collections/discounts/constants'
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
const id = z.number().int().positive()
// crypto.randomUUID() on the device
const deviceId = z.uuid()
const at = z.iso.datetime({ offset: true })
const by = z.string().trim().min(1).max(120)
const note = z.string().trim().max(ORDER_LIMITS.orderNote)

const line = z.object({
     dish: id,
     name: text,
     options: z
          .array(z.object({ group: text, choice: text, priceDelta: z.number() }))
          .max(ORDER_LIMITS.choices),
     unitPrice: money,
     quantity: z.number().int().min(1).max(ORDER_LIMITS.quantity),
     note: z.string().trim().max(ORDER_LIMITS.lineNote),
})
const lines = z.array(line).min(1).max(ORDER_LIMITS.lines)
const taxes = z.object({ serviceChargePercent: percent, vatPercent: percent })
const rate = z.number().min(0).max(1_000_000)
/** How far the kitchen got (the offline POS's Kitchen tab); none: served at once */
const kitchen = z
     .object({
          status: z.enum(['pending', 'preparing', 'ready', 'served']),
          preparingAt: at.optional(),
          readyAt: at.optional(),
          servedAt: at.optional(),
     })
     .optional()
/** A % discount given offline (cents of a percent at most), and why */
const discount = z.object({
     percent: z
          .number()
          .min(0)
          .max(DISCOUNT_LIMITS.max)
          .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6),
     reason: z.string().trim().min(1).max(DISCOUNT_LIMITS.reason),
})
const cash = z.object({
     received: money,
     receivedKhr: z.number().int().min(0).max(DRAWER_LIMITS.riel),
     changeIn: z.enum(CHANGE_MODES),
})

export const offlineSaleSchema = z.object({
     id: deviceId,
     outletId: id,
     at,
     type: z.enum(ORDER_TYPES),
     guestTag: z.string().trim().max(ORDER_LIMITS.guestTag),
     note,
     lines,
     taxes,
     rate,
     by,
     cash,
     kitchen,
     discount: discount.optional(),
})

export type OfflineSaleInput = z.output<typeof offlineSaleSchema>

/** At most this many rounds on one table served with no internet */
const ROUNDS_MAX = 50

/**
 * A table served with no internet: the visit that was open online (and the orders on the bill the
 * guest saw), the rounds sent to the kitchen offline, and the cash payment if paid
 */
export const offlineTabSchema = z.object({
     id: deviceId,
     outletId: id,
     table: id,
     online: z.object({ sessionId: id, orders: z.array(id).max(ROUNDS_MAX * 4) }).nullable(),
     taxes,
     rounds: z
          .array(
               z
                    .object({
                         id: deviceId,
                         at,
                         // Every dish taken off (a manager or the owner): none left
                         lines: z.array(line).max(ORDER_LIMITS.lines),
                         note,
                         by,
                         kitchen,
                         removed: z
                              .array(
                                   z.object({
                                        line,
                                        at,
                                        by,
                                        reason: z.string().trim().min(1).max(120),
                                   }),
                              )
                              .max(ORDER_LIMITS.lines)
                              .optional(),
                    })
                    .refine((r) => r.lines.length + (r.removed?.length ?? 0) > 0),
          )
          .max(ROUNDS_MAX),
     discount: discount.nullable().optional(),
     paid: z.object({ at, total: money, rate, by, cash }).nullable(),
})

export type OfflineTabInput = z.output<typeof offlineTabSchema>

const usd = z.number().min(0).max(DRAWER_LIMITS.amount)
const khr = z.number().int().min(0).max(DRAWER_LIMITS.riel)

/**
 * A tap on My shift with no internet (staff signed in on the device): clock in (with how their
 * drawer opened), a break started or ended, clock out (with their drawer's count)
 */
export const offlineShiftSchema = z.object({
     id: deviceId,
     outletId: id,
     staffId: id,
     at,
     step: z.discriminatedUnion('kind', [
          z.object({
               kind: z.literal('clockIn'),
               drawer: z
                    .object({
                         start: z.enum(['carry', 'new']),
                         fromDrawerId: id.nullable(),
                         usd,
                         khr,
                    })
                    .nullable(),
          }),
          z.object({ kind: z.literal('break'), on: z.boolean() }),
          z.object({
               kind: z.literal('clockOut'),
               drawer: z
                    .object({
                         countedUsd: usd,
                         countedKhr: khr,
                         note: z.string().trim().max(DRAWER_LIMITS.note),
                    })
                    .nullable(),
          }),
     ]),
})

export type OfflineShiftInput = z.output<typeof offlineShiftSchema>

/** Pay in / pay out on the drawer with no internet */
export const offlineMoveSchema = z.object({
     id: deviceId,
     outletId: id,
     at,
     kind: z.enum(MOVEMENT_KINDS),
     currency: z.enum(CASH_CURRENCIES),
     amount: z.number().positive().max(DRAWER_LIMITS.riel),
     reason: z.string().trim().min(1).max(MOVEMENT_LIMITS.reason),
     by,
})

export type OfflineMoveInput = z.output<typeof offlineMoveSchema>
