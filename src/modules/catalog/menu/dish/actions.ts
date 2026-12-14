'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import type { Payload } from 'payload'

import { ownMediaId, uploadMedia } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { getWritableMenuContext, type MenuContext } from '../../server/context'
import { menuErrorFrom } from '../../server/errors'
import {
     DISH_FIELDS,
     type DishField,
     type DishInput,
     dishSchema,
} from '../../validation/dish.schema'
import { type MenuFormState, validate } from '../../validation/errors'
import { idSchema, optionalIdSchema } from '../../validation/id.schema'
import { changesDish } from '../branch-prices'
import type { DeleteResult } from '../category/actions'

/** Dish data for Payload (the photo is handled separately) */
function toProductData(d: DishInput) {
     return {
          name: d.name,
          description: d.description,
          category: d.category,
          price: d.price,
          badge: d.badge,
          prepMinutes: d.prepMinutes,
          available: d.available,
          status: d.status,
          optionGroups: d.optionGroups,
     }
}

/** Add a dish (no id) or edit one (hidden `id`), with its photo and option groups. Owner / admin only. */
export async function saveDish(
     _prev: MenuFormState<DishField>,
     formData: FormData,
): Promise<MenuFormState<DishField>> {
     const ctx = await getWritableMenuContext()
     if (!ctx.canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(dishSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const id = optionalIdSchema.safeParse(formData.get('id'))
     if (!id.success) return { status: 'error', formError: 'generic' }
     const dish = result.data
     const { payload, user, organization } = ctx

     // A photo from the media library must be this restaurant's own image
     const libraryPhoto = dish.photoId
          ? await ownMediaId(payload, dish.photoId, organization.id)
          : null
     if (dish.photoId && libraryPhoto === null) {
          return { status: 'error', fieldErrors: { photo: 'photoType' } }
     }

     try {
          const photo = dish.photo
               ? await uploadMedia(payload, {
                      file: dish.photo,
                      alt: dish.name.en,
                      tenant: organization.id,
                      user,
                 })
               : (libraryPhoto ?? (dish.removePhoto ? null : undefined))
          // Available in: the outlets ticked "Sells here" (sent with 2 or more outlets); else a new
          // dish is sold where the owner works, an edited one keeps its outlets
          const rows = dish.branchPrices
          const outlets = rows.length
               ? rows.filter((r) => r.sell).map((r) => r.outlet)
               : id.data
                 ? undefined
                 : [ctx.outlet.id]
          const data = {
               ...toProductData(dish),
               ...(photo !== undefined ? { photo } : {}),
               ...(outlets !== undefined ? { outlets } : {}),
          }
          // The dish and its prices per branch: ONE transaction — saved together or not at all, so
          // a failure never leaves a saved dish behind an error (and a second Save a duplicate)
          const transactionID = await payload.db.beginTransaction()
          const req = transactionID != null ? { transactionID } : undefined
          try {
               const saved = id.data
                    ? await payload.update({
                           collection: 'products',
                           id: id.data,
                           data,
                           user,
                           overrideAccess: false,
                           req,
                      })
                    : await payload.create({
                           collection: 'products',
                           data: { ...data, tenant: organization.id },
                           user,
                           overrideAccess: false,
                           req,
                      })
               if (outlets?.length) {
                    await addCategoryOutlets(payload, {
                         user,
                         categoryId: dish.category,
                         outlets,
                         req,
                    })
               }
               await saveBranchPrices(payload, {
                    user,
                    organizationId: organization.id,
                    productId: saved.id,
                    rows: dish.branchPrices,
                    req,
               })
               if (transactionID != null) await payload.db.commitTransaction(transactionID)
          } catch (error) {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               throw error
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Menu: saving a dish failed' })
          return { status: 'error', ...menuErrorFrom(error, DISH_FIELDS) }
     }

     revalidatePath(APP_ROUTES.menu, 'layout')
     return { status: 'idle' }
}

/**
 * A dish sold at an outlet shows there only if its category is there too: the category gets the
 * dish's outlets it doesn't have yet (Available in). Inside the dish's transaction.
 */
async function addCategoryOutlets(
     payload: Payload,
     {
          user,
          categoryId,
          outlets,
          req,
     }: {
          user: MenuContext['user']
          categoryId: number
          outlets: number[]
          req: { transactionID: string | number } | undefined
     },
) {
     const write = { user, overrideAccess: false, depth: 0, req } as const
     const category = await payload.findByID({ collection: 'categories', id: categoryId, ...write })
     const has = (category.outlets ?? []).map((o) => relationId(o)).filter((id) => id !== undefined)
     const missing = outlets.filter((id) => !has.includes(id))
     if (missing.length === 0) return
     await payload.update({
          collection: 'categories',
          id: categoryId,
          data: { outlets: [...has, ...missing] },
          ...write,
     })
}

/**
 * Prices per branch (decided 2026-12-07): each branch's row for this dish — created, changed, or
 * removed when it no longer changes anything (no price, not sold out). Only this restaurant's
 * branches; branches the form didn't send are left as they are. Inside the dish's transaction.
 */
async function saveBranchPrices(
     payload: Payload,
     {
          user,
          organizationId,
          productId,
          rows,
          req,
     }: {
          user: MenuContext['user']
          organizationId: number
          productId: number
          rows: DishInput['branchPrices']
          req: { transactionID: string | number } | undefined
     },
) {
     if (!rows.length) return
     const tenant = { tenant: { equals: organizationId } }
     const write = { user, overrideAccess: false, depth: 0, req } as const
     // One after the other: one transaction = one database connection
     const outlets = await payload.find({
          collection: 'outlets',
          where: tenant,
          select: { name: true },
          pagination: false,
          ...write,
     })
     const existing = await payload.find({
          collection: 'outlet-product-overrides',
          where: { ...tenant, product: { equals: productId } },
          select: { outlet: true },
          pagination: false,
          ...write,
     })
     const ours = new Set(outlets.docs.map((o) => o.id))
     const rowOf = new Map(existing.docs.map((o) => [relationId(o.outlet) ?? 0, o.id]))
     for (const row of rows) {
          if (!ours.has(row.outlet)) continue
          const current = rowOf.get(row.outlet)
          const values = { price: row.price, soldOut: row.soldOut }
          if (!changesDish(values)) {
               if (current) {
                    await payload.delete({
                         collection: 'outlet-product-overrides',
                         id: current,
                         ...write,
                    })
               }
          } else if (current) {
               await payload.update({
                    collection: 'outlet-product-overrides',
                    id: current,
                    data: values,
                    ...write,
               })
          } else {
               await payload.create({
                    collection: 'outlet-product-overrides',
                    data: {
                         tenant: organizationId,
                         outlet: row.outlet,
                         product: productId,
                         ...values,
                    },
                    ...write,
               })
          }
     }
}

const availabilitySchema = z.object({ id: idSchema, available: z.boolean() })

/** The table's "Available" switch: on = orderable, off = Sold out. Saves at once. */
export async function setDishAvailable(raw: {
     id: number
     available: boolean
}): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getWritableMenuContext()
     const input = availabilitySchema.safeParse(raw)
     if (!canEdit || !input.success) return { ok: false, error: 'generic' }
     try {
          await payload.update({
               collection: 'products',
               id: input.data.id,
               data: { available: input.data.available },
               user,
               overrideAccess: false,
          })
     } catch {
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true }
}

/** Delete a dish. */
export async function deleteDish(rawId: number): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getWritableMenuContext()
     const id = idSchema.safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.delete({ collection: 'products', id: id.data, user, overrideAccess: false })
     } catch {
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true }
}
