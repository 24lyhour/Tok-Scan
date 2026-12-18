'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import {
     cancelStocktake,
     completeStocktake,
     saveStocktakeCounts,
     startStocktake,
} from '../../server/stocktakes'
import type { StocktakeErrorCode } from '../../validation/stocktake.errors'
import { type StocktakeFormState, validate } from '../../validation/stocktake.errors'
import {
     STOCKTAKE_COUNT_LIST_FIELDS,
     type StartStocktakeField,
     startStocktakeSchema,
     type StocktakeCountsField,
     stocktakeCountsSchema,
} from '../../validation/stocktake.schema'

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
     revalidatePath(APP_ROUTES.inventoryStocktakes)
     revalidatePath(APP_ROUTES.inventoryStock)
     revalidatePath(APP_ROUTES.inventoryProducts)
     revalidatePath(APP_ROUTES.inventoryMovements)
}

/** Start counting a location of THIS branch (Module 17 spec §3.7). Owner or manager (moveStock). */
export async function saveNewStocktake(
     _prev: StocktakeFormState<StartStocktakeField>,
     formData: FormData,
): Promise<StocktakeFormState<StartStocktakeField>> {
     const { payload, organization, can, who, scope } = await context()
     if (!can.moveStock) return { status: 'error', formError: 'generic' }
     const result = validate(startStocktakeSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const started = await startStocktake(
          payload,
          { ...scope, organizationCode: organization.code },
          result.data,
          who,
     )
     if (!started.ok)
          return started.error === 'notFound' || started.error === 'generic'
               ? { status: 'error', formError: started.error }
               : { status: 'error', fieldErrors: { location: started.error } }
     refresh()
     return { status: 'idle' }
}

/** Save what was counted so far; the count stays open. The owner or a manager. */
export async function saveCounts(
     _prev: StocktakeFormState<StocktakeCountsField>,
     formData: FormData,
): Promise<StocktakeFormState<StocktakeCountsField>> {
     const { payload, can, scope } = await context()
     if (!can.moveStock) return { status: 'error', formError: 'generic' }
     const result = validate(
          stocktakeCountsSchema,
          formValues(formData, STOCKTAKE_COUNT_LIST_FIELDS),
     )
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const saved = await saveStocktakeCounts(payload, scope, result.data)
     if (!saved.ok) return { status: 'error', formError: saved.error }
     refresh()
     return { status: 'idle' }
}

/** Complete a count: each counted item is set to what was counted. The owner or a manager. */
export async function finishStocktake(
     rawId: unknown,
): Promise<{ ok: true } | { ok: false; error: StocktakeErrorCode }> {
     const { payload, can, who, scope } = await context()
     const id = idSchema.safeParse(rawId)
     if (!can.moveStock || !id.success) return { ok: false, error: 'notFound' }
     const done = await completeStocktake(payload, scope, id.data, who)
     if (done.ok) refresh()
     return done
}

/** Close a count without changing stock. The owner or a manager. */
export async function dropStocktake(rawId: unknown): Promise<{ ok: boolean }> {
     const { payload, can, scope } = await context()
     const id = idSchema.safeParse(rawId)
     if (!can.moveStock || !id.success) return { ok: false }
     const done = await cancelStocktake(payload, scope, id.data)
     if (done.ok) refresh()
     return { ok: done.ok }
}
