/**
 * Receive goods — Zod schema shared by the form and the server action. The lines are posted as
 * three lists, row by row (`lineItem`, `lineQuantity`, `lineCost`); empty rows are dropped.
 */
import { z } from 'zod'

import { optionalText, type SchemaField } from '@/shared/lib/validation'

import { STOCK_RECEIPT_LIMITS } from '../collections/stock-receipts/constants'
import { roundQty } from '../logic/stock'

/** Multi-value fields (read with formData.getAll) */
export const RECEIPT_LIST_FIELDS = ['lineItem', 'lineQuantity', 'lineCost'] as const

const list = z
     .union([z.array(z.string()), z.string()])
     .optional()
     .transform((v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]))

const num = (v: string) => Number(v.replace(/,/g, '').trim())

export const receiptSchema = z
     .object({
          location: z.coerce.number('required').int('required').positive('required'),
          supplier: optionalText(STOCK_RECEIPT_LIMITS.supplier),
          invoiceRef: optionalText(STOCK_RECEIPT_LIMITS.invoiceRef),
          lineItem: list,
          lineQuantity: list,
          lineCost: list,
          /** Not posted: where the lines' errors are shown */
          lines: z.unknown().optional(),
     })
     .transform((v, ctx) => {
          const lines: { item: number; quantity: number; cost: number }[] = []
          const rows = Math.max(v.lineItem.length, v.lineQuantity.length, v.lineCost.length)
          for (let i = 0; i < rows; i++) {
               const rawItem = (v.lineItem[i] ?? '').trim()
               const rawQty = (v.lineQuantity[i] ?? '').trim()
               const rawCost = (v.lineCost[i] ?? '').trim()
               if (!rawItem && !rawQty && !rawCost) continue
               const item = Number(rawItem)
               const quantity = num(rawQty)
               const cost = rawCost === '' ? 0 : num(rawCost)
               const fail = (message: string) => {
                    ctx.addIssue({ code: 'custom', path: ['lines'], message })
                    return z.NEVER
               }
               if (!rawItem || !Number.isInteger(item) || item <= 0) return fail('required')
               if (
                    !rawQty ||
                    !Number.isFinite(quantity) ||
                    quantity <= 0 ||
                    quantity > STOCK_RECEIPT_LIMITS.quantityMax ||
                    !Number.isFinite(cost) ||
                    cost < 0 ||
                    cost > STOCK_RECEIPT_LIMITS.costMax
               ) {
                    return fail('numberInvalid')
               }
               if (lines.some((l) => l.item === item)) return fail('duplicate')
               lines.push({
                    item,
                    quantity: roundQty(quantity),
                    cost: Math.round(cost * 10000) / 10000,
               })
          }
          if (lines.length === 0) {
               ctx.addIssue({ code: 'custom', path: ['lines'], message: 'linesRequired' })
               return z.NEVER
          }
          if (lines.length > STOCK_RECEIPT_LIMITS.lines) {
               ctx.addIssue({ code: 'custom', path: ['lines'], message: 'tooMany' })
               return z.NEVER
          }
          return {
               location: v.location,
               supplier: v.supplier,
               invoiceRef: v.invoiceRef,
               lines,
          }
     })

export type ReceiptField = SchemaField<typeof receiptSchema>
export type ReceiptInput = z.output<typeof receiptSchema>

/** Field order on screen (the first invalid one gets focus) */
export const RECEIPT_FIELDS: readonly ReceiptField[] = [
     'location',
     'supplier',
     'invoiceRef',
     'lines',
]
