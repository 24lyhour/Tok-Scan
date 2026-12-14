'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { adjustStock } from '../../server/ledger'
import { type StockAdjustFormState, validate } from '../../validation/stock-adjust.errors'
import { type StockAdjustField, stockAdjustSchema } from '../../validation/stock-adjust.schema'

/**
 * Adjust stock at THIS branch (Module 17 spec §1.6): add, remove, waste or count, with a reason —
 * one ledger line. The owner or a manager (spec §5); saved under who did it (their name and, on a
 * staff device, the staff member).
 */
export async function saveStockAdjustment(
     _prev: StockAdjustFormState<StockAdjustField>,
     formData: FormData,
): Promise<StockAdjustFormState<StockAdjustField>> {
     const { payload, user, organization, outlet, member, can } = await getWritableOrgContext()
     if (!can.receiveStock) return { status: 'error', formError: 'generic' }
     const result = validate(stockAdjustSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const saved = await adjustStock(
          payload,
          { organizationId: organization.id, outletId: outlet.id },
          result.data,
          {
               by: member?.name ?? (user.name?.trim() || user.email),
               staff: member?.id ?? null,
          },
     )
     if (!saved.ok) return { status: 'error', formError: saved.error }
     revalidatePath(APP_ROUTES.inventoryStock)
     return { status: 'idle' }
}
