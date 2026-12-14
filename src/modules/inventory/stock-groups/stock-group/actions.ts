'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getTranslations } from '@/i18n/server'
import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { toTranslatedText } from '@/shared/i18n/translated-text'
import { formValues } from '@/shared/lib/validation'

import { STOCK_GROUP_LIMITS, USUAL_STOCK_GROUPS } from '../../collections/stock-groups/constants'
import {
     type StockGroupErrorCode,
     type StockGroupFormState,
     validate,
} from '../../validation/stock-group.errors'
import { type StockGroupField, stockGroupSchema } from '../../validation/stock-group.schema'

const idSchema = z.coerce.number().int().positive()

const refresh = () => {
     revalidatePath(APP_ROUTES.stockGroups)
     revalidatePath(APP_ROUTES.stockItems)
}

/**
 * Add a stock group (no id) or rename one (hidden `id`). The owner in their own browser only, like
 * stock items (spec §5 🛡). The organization comes from the signed-in context, never the form.
 */
export async function saveStockGroup(
     _prev: StockGroupFormState<StockGroupField>,
     formData: FormData,
): Promise<StockGroupFormState<StockGroupField>> {
     const { payload, user, organization, canSetUp } = await getWritableOrgContext()
     if (!canSetUp) return { status: 'error', formError: 'generic' }

     const result = validate(stockGroupSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const rawId = formData.get('id')
     const id = rawId ? idSchema.safeParse(rawId) : null
     if (id && !id.success) return { status: 'error', formError: 'generic' }
     const mine = { tenant: { equals: organization.id } }
     try {
          if (id) {
               const { docs } = await payload.update({
                    collection: 'stock-groups',
                    where: { ...mine, id: { equals: id.data } },
                    data: result.data,
                    user,
                    overrideAccess: false,
               })
               if (!docs[0]) return { status: 'error', formError: 'generic' }
          } else {
               const { totalDocs } = await payload.count({
                    collection: 'stock-groups',
                    where: mine,
                    user,
                    overrideAccess: false,
               })
               if (totalDocs >= STOCK_GROUP_LIMITS.perOrganization)
                    return { status: 'error', formError: 'tooMany' }
               await payload.create({
                    collection: 'stock-groups',
                    data: { ...result.data, tenant: organization.id },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock groups: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     refresh()
     return { status: 'idle' }
}

export type StockGroupResult = { ok: true } | { ok: false; error: StockGroupErrorCode }

/**
 * Delete a group of this organization — refused while an item in use is in it (move those items
 * first). Archived items in it lose the group (the database sets their link to null).
 */
export async function deleteStockGroup(rawId: unknown): Promise<StockGroupResult> {
     const { payload, user, organization, canSetUp } = await getWritableOrgContext()
     const id = idSchema.safeParse(rawId)
     if (!canSetUp || !id.success) return { ok: false, error: 'generic' }
     const mine = { tenant: { equals: organization.id } }
     try {
          const { totalDocs } = await payload.count({
               collection: 'stock-items',
               where: { ...mine, group: { equals: id.data }, status: { not_equals: 'archived' } },
               user,
               overrideAccess: false,
          })
          if (totalDocs > 0) return { ok: false, error: 'inUse' }
          const { docs } = await payload.delete({
               collection: 'stock-groups',
               where: { ...mine, id: { equals: id.data } },
               user,
               overrideAccess: false,
          })
          if (!docs[0]) return { ok: false, error: 'generic' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock groups: deleting failed' })
          return { ok: false, error: 'generic' }
     }
     refresh()
     return { ok: true }
}

/**
 * A restaurant with no groups yet: the usual ones in one tap, named in English, Khmer and Chinese
 * from the i18n files (never typed in code). Owner only; nothing when it has groups already.
 */
export async function addUsualStockGroups(): Promise<StockGroupResult> {
     const { payload, user, organization, canSetUp } = await getWritableOrgContext()
     if (!canSetUp) return { ok: false, error: 'generic' }
     const [en, km, zh] = await Promise.all(
          (['en', 'km', 'zh'] as const).map((locale) =>
               getTranslations('inventoryStockGroups', locale).then(({ m }) => m.usual.names),
          ),
     )
     const mine = { tenant: { equals: organization.id } }
     try {
          const { totalDocs } = await payload.count({
               collection: 'stock-groups',
               where: mine,
               user,
               overrideAccess: false,
          })
          if (totalDocs > 0) return { ok: true }
          for (const [i, key] of USUAL_STOCK_GROUPS.entries()) {
               await payload.create({
                    collection: 'stock-groups',
                    data: {
                         name: toTranslatedText(en![key], km![key], zh![key]),
                         sortOrder: i + 1,
                         tenant: organization.id,
                    },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Stock groups: adding the usual ones failed' })
          return { ok: false, error: 'generic' }
     }
     refresh()
     return { ok: true }
}
