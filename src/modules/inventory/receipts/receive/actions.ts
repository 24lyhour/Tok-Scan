'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { receiveGoods } from '../../server/ledger'
import { type ReceiptFormState, validate } from '../../validation/receipt.errors'
import {
     RECEIPT_LIST_FIELDS,
     type ReceiptField,
     receiptSchema,
} from '../../validation/receipt.schema'

/**
 * Receive goods at THIS branch (Module 17 spec §3.5): the delivery's lines go into the chosen
 * location's stock and update the items' average cost — one receipt (GRN-…). The owner or a manager
 * (spec §5); saved under who did it.
 */
export async function saveReceipt(
     _prev: ReceiptFormState<ReceiptField>,
     formData: FormData,
): Promise<ReceiptFormState<ReceiptField>> {
     const { payload, user, organization, outlet, member, can } = await getWritableOrgContext()
     if (!can.receiveStock) return { status: 'error', formError: 'generic' }
     const result = validate(receiptSchema, formValues(formData, RECEIPT_LIST_FIELDS))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const saved = await receiveGoods(
          payload,
          {
               organizationId: organization.id,
               organizationCode: organization.code,
               outletId: outlet.id,
          },
          result.data,
          { by: member?.name ?? (user.name?.trim() || user.email), staff: member?.id ?? null },
     )
     if (!saved.ok) return { status: 'error', formError: saved.error }
     revalidatePath(APP_ROUTES.inventoryReceipts)
     revalidatePath(APP_ROUTES.inventoryStock)
     return { status: 'idle' }
}
