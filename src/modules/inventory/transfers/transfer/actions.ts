'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { cancelTransfer, receiveTransfer, sendTransfer } from '../../server/transfers'
import { type TransferFormState, validate } from '../../validation/transfer.errors'
import {
     RECEIVE_TRANSFER_LIST_FIELDS,
     type ReceiveTransferField,
     receiveTransferSchema,
     TRANSFER_LIST_FIELDS,
     type TransferField,
     transferSchema,
} from '../../validation/transfer.schema'

const idSchema = z.coerce.number().int().positive()

/** Who did it, for the ledger: the staff member, or the owner */
async function context() {
     const ctx = await getWritableOrgContext()
     const who = {
          by: ctx.member?.name ?? (ctx.user.name?.trim() || ctx.user.email),
          staff: ctx.member?.id ?? null,
     }
     const scope = { organizationId: ctx.organization.id, outletId: ctx.outlet.id }
     return { ...ctx, who, scope }
}

const refresh = () => {
     revalidatePath(APP_ROUTES.inventoryTransfers)
     revalidatePath(APP_ROUTES.inventoryStock)
     revalidatePath(APP_ROUTES.inventoryProducts)
}

/**
 * Send stock from a location of THIS branch (Module 17 spec §3.6): inside the branch it moves at
 * once; to another branch it waits there as Incoming. The owner or a manager (spec §5: moveStock).
 */
export async function saveTransfer(
     _prev: TransferFormState<TransferField>,
     formData: FormData,
): Promise<TransferFormState<TransferField>> {
     const { payload, organization, can, who, scope } = await context()
     if (!can.moveStock) return { status: 'error', formError: 'generic' }
     const result = validate(transferSchema, formValues(formData, TRANSFER_LIST_FIELDS))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const sent = await sendTransfer(
          payload,
          { ...scope, organizationCode: organization.code },
          result.data,
          who,
     )
     if (!sent.ok)
          return sent.error === 'sameLocation'
               ? { status: 'error', fieldErrors: { to: 'sameLocation' } }
               : { status: 'error', formError: sent.error }
     refresh()
     return { status: 'idle' }
}

/** THIS branch receives a transfer sent to it, with what arrived. The owner or a manager. */
export async function saveTransferReceipt(
     _prev: TransferFormState<ReceiveTransferField>,
     formData: FormData,
): Promise<TransferFormState<ReceiveTransferField>> {
     const { payload, can, who, scope } = await context()
     if (!can.moveStock) return { status: 'error', formError: 'generic' }
     const result = validate(
          receiveTransferSchema,
          formValues(formData, RECEIVE_TRANSFER_LIST_FIELDS),
     )
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const done = await receiveTransfer(payload, scope, result.data, who)
     if (!done.ok) return { status: 'error', formError: done.error }
     refresh()
     return { status: 'idle' }
}

/** THIS branch takes back a transfer it sent that was not received yet. The owner or a manager. */
export async function cancelStockTransfer(rawId: unknown): Promise<{ ok: boolean }> {
     const { payload, can, who, scope } = await context()
     const id = idSchema.safeParse(rawId)
     if (!can.moveStock || !id.success) return { ok: false }
     const done = await cancelTransfer(payload, scope, id.data, who)
     if (done.ok) refresh()
     return { ok: done.ok }
}
