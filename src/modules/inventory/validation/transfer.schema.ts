/**
 * Stock transfers — Zod schemas shared by the forms and the server actions. Send: from, to, a note
 * and lines posted as two lists row by row (`lineItem`, `lineQuantity`, in base units); empty rows
 * are dropped. Receive: the transfer and what arrived of each item (`receivedItem`,
 * `receivedQuantity`).
 */
import { z } from 'zod'

import { optionalText, type SchemaField } from '@/shared/lib/validation'

import { STOCK_TRANSFER_LIMITS } from '../collections/stock-transfers/constants'
import { roundQty } from '../logic/stock'

/** Multi-value fields (read with formData.getAll) */
export const TRANSFER_LIST_FIELDS = ['lineItem', 'lineQuantity'] as const
export const RECEIVE_TRANSFER_LIST_FIELDS = ['receivedItem', 'receivedQuantity'] as const

const list = z
     .union([z.array(z.string()), z.string()])
     .optional()
     .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]))

const num = (v: string) => Number(v.replace(/,/g, '').trim())
const id = z.coerce.number('required').int('required').positive('required')

export const transferSchema = z
     .object({
          from: id,
          to: id,
          note: optionalText(STOCK_TRANSFER_LIMITS.note),
          lineItem: list,
          lineQuantity: list,
          /** Not posted: where the lines' errors are shown */
          lines: z.unknown().optional(),
     })
     .transform((v, ctx) => {
          if (v.from === v.to) {
               ctx.addIssue({ code: 'custom', path: ['to'], message: 'sameLocation' })
               return z.NEVER
          }
          const lines: { item: number; quantity: number }[] = []
          const rows = Math.max(v.lineItem.length, v.lineQuantity.length)
          for (let i = 0; i < rows; i++) {
               const rawItem = (v.lineItem[i] ?? '').trim()
               const rawQty = (v.lineQuantity[i] ?? '').trim()
               if (!rawItem && !rawQty) continue
               const item = Number(rawItem)
               const quantity = num(rawQty)
               const fail = (message: string) => {
                    ctx.addIssue({ code: 'custom', path: ['lines'], message })
                    return z.NEVER
               }
               if (!rawItem || !Number.isInteger(item) || item <= 0) return fail('required')
               if (
                    !rawQty ||
                    !Number.isFinite(quantity) ||
                    roundQty(quantity) <= 0 ||
                    quantity > STOCK_TRANSFER_LIMITS.quantityMax
               )
                    return fail('numberInvalid')
               if (lines.some((l) => l.item === item)) return fail('duplicate')
               lines.push({ item, quantity: roundQty(quantity) })
          }
          if (lines.length === 0) {
               ctx.addIssue({ code: 'custom', path: ['lines'], message: 'linesRequired' })
               return z.NEVER
          }
          if (lines.length > STOCK_TRANSFER_LIMITS.lines) {
               ctx.addIssue({ code: 'custom', path: ['lines'], message: 'tooMany' })
               return z.NEVER
          }
          return { from: v.from, to: v.to, note: v.note, lines }
     })

export type TransferField = SchemaField<typeof transferSchema>
export type TransferInput = z.output<typeof transferSchema>

/** Field order on screen (the first invalid one gets focus) */
export const TRANSFER_FIELDS: readonly TransferField[] = ['from', 'to', 'lines', 'note']

export const receiveTransferSchema = z
     .object({
          id,
          receivedItem: list,
          receivedQuantity: list,
          lines: z.unknown().optional(),
     })
     .transform((v, ctx) => {
          const received: { item: number; quantity: number }[] = []
          for (let i = 0; i < v.receivedItem.length; i++) {
               const item = Number(v.receivedItem[i])
               const raw = (v.receivedQuantity[i] ?? '').trim()
               const quantity = raw === '' ? 0 : num(raw)
               if (
                    !Number.isInteger(item) ||
                    item <= 0 ||
                    !Number.isFinite(quantity) ||
                    quantity < 0 ||
                    quantity > STOCK_TRANSFER_LIMITS.quantityMax
               ) {
                    ctx.addIssue({ code: 'custom', path: ['lines'], message: 'numberInvalid' })
                    return z.NEVER
               }
               received.push({ item, quantity: roundQty(quantity) })
          }
          return { id: v.id, received }
     })

export type ReceiveTransferField = SchemaField<typeof receiveTransferSchema>
export const RECEIVE_TRANSFER_FIELDS: readonly ReceiveTransferField[] = ['lines']
