'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import {
     type CheckoutPaymentErrorCode,
     type CheckoutPaymentFormState,
     validate,
} from '../../validation/checkout-payment.errors'
import {
     type CheckoutPaymentField,
     checkoutPaymentSchema,
} from '../../validation/checkout-payment.schema'

/** Add a checkout payment. Owner / admin only; the same Zod schema as the form. */
export async function saveCheckoutPayment(
     _prev: CheckoutPaymentFormState<CheckoutPaymentField>,
     formData: FormData,
): Promise<CheckoutPaymentFormState<CheckoutPaymentField>> {
     const { payload, user, organization, canEdit } = await getOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(checkoutPaymentSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     try {
          await payload.create({
               collection: 'checkout-payments',
               data: { ...result.data, tenant: organization.id },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Checkout payments: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.checkoutPayments)
     return { status: 'idle' }
}

export type DeleteCheckoutPaymentResult =
     { ok: true } | { ok: false; error: CheckoutPaymentErrorCode }

/** Delete a checkout payment of this organization. Owner / admin only. */
export async function deleteCheckoutPayment(rawId: unknown): Promise<DeleteCheckoutPaymentResult> {
     const { payload, user, organization, canEdit } = await getOrgContext()
     const id = z.number().int().positive().safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.delete({
               collection: 'checkout-payments',
               where: { id: { equals: id.data }, tenant: { equals: organization.id } },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Checkout payments: deleting failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.checkoutPayments)
     return { ok: true }
}
