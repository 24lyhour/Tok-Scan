'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { type InventoryErrorCode, type InventoryFormState, validate } from '../../validation/errors'
import { type InventoryField, inventorySchema } from '../../validation/inventory.schema'

/** Add a inventory. Owner / admin only; the same Zod schema as the form. */
export async function saveInventory(
     _prev: InventoryFormState<InventoryField>,
     formData: FormData,
): Promise<InventoryFormState<InventoryField>> {
     const { payload, user, organization, canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(inventorySchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     try {
          await payload.create({
               collection: 'inventories',
               data: { ...result.data, tenant: organization.id },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Inventories: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.inventory)
     return { status: 'idle' }
}

export type DeleteInventoryResult = { ok: true } | { ok: false; error: InventoryErrorCode }

/** Delete a inventory of this organization. Owner / admin only. */
export async function deleteInventory(rawId: unknown): Promise<DeleteInventoryResult> {
     const { payload, user, organization, canEdit } = await getWritableOrgContext()
     const id = z.number().int().positive().safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.delete({
               collection: 'inventories',
               where: { id: { equals: id.data }, tenant: { equals: organization.id } },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Inventories: deleting failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.inventory)
     return { ok: true }
}
