'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { type AdjustResult, refundPayment, setDiscount, voidBillOrder } from '../server/adjust'
import {
     type DiscountField,
     discountSchema,
     type RefundField,
     refundSchema,
     type VoidField,
     voidSchema,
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
     const ctx = await getOrgContext()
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
