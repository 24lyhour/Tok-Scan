'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import {
     type AdjustResult,
     cancelBill,
     editBillItems,
     moveTable,
     type MoveTableResult,
     refundPayment,
     setDiscount,
     voidBillOrder,
} from '../server/adjust'
import {
     type ChangeBillField,
     changeBillSchema,
     type DiscountField,
     discountSchema,
     type RefundField,
     refundSchema,
     type VoidField,
     voidSchema,
     editLinesSchema,
} from '../validation/adjust.schema'
import { type BillingErrorCode, type BillingFormState, validate } from '../validation/errors'

const idSchema = z.coerce.number().int().positive()

/** Approval errors belong under the PIN field; anything else is about the whole form */
const PIN_ERRORS: readonly BillingErrorCode[] = [
     'pinRequired',
     'pinWrong',
     'pinLocked',
     'notAllowed',
]

function toState<F extends string>(
     result: AdjustResult,
     fieldOf: Partial<Record<BillingErrorCode, F>> = {},
): BillingFormState<F> {
     if (result.ok) {
          revalidatePath(APP_ROUTES.billing)
          revalidatePath(APP_ROUTES.pos)
          revalidatePath(APP_ROUTES.cashDrawer)
          revalidatePath(APP_ROUTES.orders)
          revalidatePath(APP_ROUTES.kitchen)
          return { status: 'idle' }
     }
     const field = PIN_ERRORS.includes(result.error) ? ('pin' as F) : fieldOf[result.error]
     return field
          ? {
                 status: 'error',
                 fieldErrors: { [field]: result.error } as Partial<Record<F, BillingErrorCode>>,
            }
          : { status: 'error', formError: result.error }
}

/** The owner, or staff who may take payments, of this branch */
async function counterContext() {
     const ctx = await getWritableOrgContext()
     return ctx.can.processPayments ? ctx : null
}

/** "% Discount" on a visit's bill */
export async function saveDiscount(
     _prev: BillingFormState<DiscountField>,
     formData: FormData,
): Promise<BillingFormState<DiscountField>> {
     const ctx = await counterContext()
     const sessionId = idSchema.safeParse(formData.get('sessionId'))
     if (!ctx || !sessionId.success) return { status: 'error', formError: 'generic' }
     const result = validate(discountSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     return toState(await setDiscount(ctx, { sessionId: sessionId.data, ...result.data }), {
          discountInvalid: 'percent',
     })
}

/** "Void" an order of the bill */
export async function voidOrderOfBill(
     _prev: BillingFormState<VoidField>,
     formData: FormData,
): Promise<BillingFormState<VoidField>> {
     const ctx = await counterContext()
     const orderId = idSchema.safeParse(formData.get('orderId'))
     if (!ctx || !orderId.success) return { status: 'error', formError: 'generic' }
     const result = validate(voidSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     return toState(await voidBillOrder(ctx, { orderId: orderId.data, ...result.data }))
}

/** "Refund" a payment of today */
export async function refundOfPayment(
     _prev: BillingFormState<RefundField>,
     formData: FormData,
): Promise<BillingFormState<RefundField>> {
     const ctx = await counterContext()
     const paymentId = idSchema.safeParse(formData.get('paymentId'))
     if (!ctx || !paymentId.success) return { status: 'error', formError: 'generic' }
     const result = validate(refundSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     return toState(await refundPayment(ctx, { paymentId: paymentId.data, ...result.data }), {
          tooMuch: 'amount',
          notEnoughCash: 'amount',
     })
}

/** POS "Edit" before the charge: new quantities for the dishes already sent */
export async function editBillAction(
     _prev: BillingFormState<ChangeBillField>,
     formData: FormData,
): Promise<BillingFormState<ChangeBillField>> {
     const ctx = await counterContext()
     const sessionId = idSchema.safeParse(formData.get('sessionId'))
     let raw: unknown = null
     try {
          raw = JSON.parse(String(formData.get('lines') ?? ''))
     } catch {
          raw = null
     }
     const lines = editLinesSchema.safeParse(raw)
     if (!ctx || !sessionId.success || !lines.success) {
          return { status: 'error', formError: 'generic' }
     }
     const result = validate(changeBillSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     return toState(
          await editBillItems(ctx, {
               sessionId: sessionId.data,
               lines: lines.data,
               ...result.data,
          }),
          { required: 'reason' },
     )
}

/** POS "Cancel" before the charge: the whole bill */
export async function cancelBillAction(
     _prev: BillingFormState<ChangeBillField>,
     formData: FormData,
): Promise<BillingFormState<ChangeBillField>> {
     const ctx = await counterContext()
     const sessionId = idSchema.safeParse(formData.get('sessionId'))
     if (!ctx || !sessionId.success) return { status: 'error', formError: 'generic' }
     const result = validate(changeBillSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     return toState(await cancelBill(ctx, { sessionId: sessionId.data, ...result.data }), {
          required: 'reason',
     })
}

/** "Move table" on the POS: to a free table, or onto a table with guests (one bill for both) */
export async function moveTableAction(
     rawSessionId: number,
     rawTableId: number,
): Promise<MoveTableResult> {
     const ctx = await counterContext()
     const sessionId = idSchema.safeParse(rawSessionId)
     const tableId = idSchema.safeParse(rawTableId)
     if (!ctx || !sessionId.success || !tableId.success) return { ok: false, error: 'generic' }
     const result = await moveTable(ctx, { sessionId: sessionId.data, tableId: tableId.data })
     if (result.ok) toState({ ok: true })
     return result
}
