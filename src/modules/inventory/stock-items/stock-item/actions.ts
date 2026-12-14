'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import {
     type StockItemErrorCode,
     type StockItemFormState,
     validate,
} from '../../validation/stock-item.errors'
import { type StockItemField, stockItemSchema } from '../../validation/stock-item.schema'

const idSchema = z.coerce.number().int().positive()

/**
 * Add a stock item (no id) or edit one (hidden `id`). The owner in their own browser only (spec §5:
 * stock items 🛡); the same Zod schema as the form. The starting cost is kept when left empty.
 */
export async function saveStockItem(
     _prev: StockItemFormState<StockItemField>,
     formData: FormData,
): Promise<StockItemFormState<StockItemField>> {
     const { payload, user, organization, outlet, canSetUp } = await getWritableOrgContext()
     if (!canSetUp) return { status: 'error', formError: 'generic' }

     const result = validate(stockItemSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const rawId = formData.get('id')
     const id = rawId ? idSchema.safeParse(rawId) : null
     if (id && !id.success) return { status: 'error', formError: 'generic' }
     // Available in: as ticked; not posted (one outlet) → unchanged, a new one → this outlet only
     const { averageCost, outlets, ...rest } = result.data
     const fields = outlets === undefined ? rest : { ...rest, outlets }
     const data = averageCost === undefined ? fields : { ...fields, averageCost }
     // The group must be one of this restaurant's own
     if (rest.group !== null) {
          const { totalDocs } = await payload.count({
               collection: 'stock-groups',
               where: { id: { equals: rest.group }, tenant: { equals: organization.id } },
               user,
               overrideAccess: false,
          })
          if (totalDocs === 0) return { status: 'error', fieldErrors: { group: 'required' } }
     }
     try {
          if (id) {
               await payload.update({
                    collection: 'stock-items',
                    where: { id: { equals: id.data }, tenant: { equals: organization.id } },
                    data,
                    user,
                    overrideAccess: false,
               })
          } else {
               await payload.create({
                    collection: 'stock-items',
                    // No starting cost: 0 until goods are received
                    data: {
                         ...rest,
                         outlets: outlets ?? [outlet.id],
                         averageCost: averageCost ?? 0,
                         tenant: organization.id,
                    },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock items: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.stockItems)
     revalidatePath(APP_ROUTES.stockGroups)
     return { status: 'idle' }
}

export type ArchiveStockItemResult = { ok: true } | { ok: false; error: StockItemErrorCode }

/**
 * Archive a stock item of this organization: hidden from lists, kept for its history (the stock
 * ledger names it, spec §3.1 — never deleted). Owner only.
 */
export async function archiveStockItem(rawId: unknown): Promise<ArchiveStockItemResult> {
     const { payload, user, organization, canSetUp } = await getWritableOrgContext()
     const id = idSchema.safeParse(rawId)
     if (!canSetUp || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.update({
               collection: 'stock-items',
               where: { id: { equals: id.data }, tenant: { equals: organization.id } },
               data: { status: 'archived' },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock items: archiving failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.stockItems)
     return { ok: true }
}
