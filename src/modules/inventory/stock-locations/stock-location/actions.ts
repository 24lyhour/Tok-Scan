'use server'

import { revalidatePath } from 'next/cache'
import type { Payload } from 'payload'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { STOCK_LOCATION_LIMITS } from '../../collections/stock-locations/constants'
import {
     type StockLocationErrorCode,
     type StockLocationFormState,
     validate,
} from '../../validation/stock-location.errors'
import {
     type StockLocationField,
     stockLocationSchema,
} from '../../validation/stock-location.schema'

const idSchema = z.coerce.number().int().positive()

type Scope = { organizationId: number; outletId: number }

/** This branch's locations in use */
const activeWhere = (scope: Scope) => ({
     tenant: { equals: scope.organizationId },
     outlet: { equals: scope.outletId },
     status: { not_equals: 'archived' as const },
})

/** Only one sales location per branch: the others lose it */
async function clearOtherSalesDefault(
     payload: Payload,
     user: Awaited<ReturnType<typeof getWritableOrgContext>>['user'],
     scope: Scope,
     keepId: number,
) {
     await payload.update({
          collection: 'stock-locations',
          where: {
               ...activeWhere(scope),
               salesDefault: { equals: true },
               id: { not_equals: keepId },
          },
          data: { salesDefault: false },
          user,
          overrideAccess: false,
     })
}

/**
 * Add a location to THIS branch (no id) or edit one (hidden `id`). The owner in their own browser
 * only (spec §5). The branch comes from the signed-in context, never from the form.
 */
export async function saveStockLocation(
     _prev: StockLocationFormState<StockLocationField>,
     formData: FormData,
): Promise<StockLocationFormState<StockLocationField>> {
     const { payload, user, organization, outlet, canSetUp } = await getWritableOrgContext()
     if (!canSetUp) return { status: 'error', formError: 'generic' }
     const scope = { organizationId: organization.id, outletId: outlet.id }

     const result = validate(stockLocationSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const rawId = formData.get('id')
     const id = rawId ? idSchema.safeParse(rawId) : null
     if (id && !id.success) return { status: 'error', formError: 'generic' }
     try {
          let savedId: number
          if (id) {
               const { docs } = await payload.update({
                    collection: 'stock-locations',
                    where: { ...activeWhere(scope), id: { equals: id.data } },
                    data: result.data,
                    user,
                    overrideAccess: false,
               })
               if (!docs[0]) return { status: 'error', formError: 'generic' }
               savedId = docs[0].id
          } else {
               const { totalDocs } = await payload.count({
                    collection: 'stock-locations',
                    where: activeWhere(scope),
                    user,
                    overrideAccess: false,
               })
               if (totalDocs >= STOCK_LOCATION_LIMITS.perOutlet)
                    return { status: 'error', formError: 'tooMany' }
               const created = await payload.create({
                    collection: 'stock-locations',
                    data: { ...result.data, tenant: organization.id, outlet: outlet.id },
                    user,
                    overrideAccess: false,
               })
               savedId = created.id
          }
          if (result.data.salesDefault) await clearOtherSalesDefault(payload, user, scope, savedId)
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock locations: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.stockLocations)
     return { status: 'idle' }
}

export type StockLocationResult = { ok: true } | { ok: false; error: StockLocationErrorCode }

/**
 * A branch with no locations yet: the usual two — Store room, and Kitchen (where sold dishes take
 * their recipe from). Owner only; nothing when the branch has locations already.
 */
export async function addUsualStockLocations(names: {
     store: string
     kitchen: string
}): Promise<StockLocationResult> {
     const { payload, user, organization, outlet, canSetUp } = await getWritableOrgContext()
     const parsed = z
          .object({
               store: z.string().trim().min(1).max(STOCK_LOCATION_LIMITS.name),
               kitchen: z.string().trim().min(1).max(STOCK_LOCATION_LIMITS.name),
          })
          .safeParse(names)
     if (!canSetUp || !parsed.success) return { ok: false, error: 'generic' }
     const scope = { organizationId: organization.id, outletId: outlet.id }
     try {
          const { totalDocs } = await payload.count({
               collection: 'stock-locations',
               where: activeWhere(scope),
               user,
               overrideAccess: false,
          })
          if (totalDocs > 0) return { ok: true }
          for (const [name, kind, salesDefault] of [
               [parsed.data.store, 'store', false],
               [parsed.data.kitchen, 'kitchen', true],
          ] as const) {
               await payload.create({
                    collection: 'stock-locations',
                    data: { name, kind, salesDefault, tenant: organization.id, outlet: outlet.id },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock locations: adding the usual ones failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.stockLocations)
     return { ok: true }
}

/** Archive a location of this branch: hidden, kept for its history (never deleted). Owner only. */
export async function archiveStockLocation(rawId: unknown): Promise<StockLocationResult> {
     const { payload, user, organization, outlet, canSetUp } = await getWritableOrgContext()
     const id = idSchema.safeParse(rawId)
     if (!canSetUp || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.update({
               collection: 'stock-locations',
               where: {
                    ...activeWhere({ organizationId: organization.id, outletId: outlet.id }),
                    id: { equals: id.data },
               },
               data: { status: 'archived', salesDefault: false },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock locations: archiving failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.stockLocations)
     return { ok: true }
}
