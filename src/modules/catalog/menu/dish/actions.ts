'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { getMenuContext, type MenuContext } from '../../server/context'
import { menuErrorFrom } from '../../server/errors'
import {
     DISH_FIELDS,
     type DishField,
     type DishInput,
     dishSchema,
} from '../../validation/dish.schema'
import { type MenuFormState, validate } from '../../validation/errors'
import { idSchema, optionalIdSchema } from '../../validation/id.schema'
import type { DeleteResult } from '../category/actions'

/** Store a new photo in `media` (it belongs to the restaurant, like the logo). */
async function uploadPhoto(ctx: MenuContext, photo: File, alt: string): Promise<number> {
     const media = await ctx.payload.create({
          collection: 'media',
          data: { alt, tenant: ctx.organization.id },
          file: {
               data: Buffer.from(await photo.arrayBuffer()),
               mimetype: photo.type,
               name: photo.name,
               size: photo.size,
          },
          user: ctx.user,
          overrideAccess: false,
     })
     return media.id
}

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
     const ctx = await getMenuContext()
     if (!ctx.canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(dishSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const id = optionalIdSchema.safeParse(formData.get('id'))
     if (!id.success) return { status: 'error', formError: 'generic' }
     const dish = result.data
     const { payload, user, organization } = ctx

     try {
          const photo = dish.photo
               ? await uploadPhoto(ctx, dish.photo, dish.name.en)
               : dish.removePhoto
                 ? null
                 : undefined
          const data = { ...toProductData(dish), ...(photo !== undefined ? { photo } : {}) }
          if (id.data) {
               await payload.update({
                    collection: 'products',
                    id: id.data,
                    data,
                    user,
                    overrideAccess: false,
               })
          } else {
               await payload.create({
                    collection: 'products',
                    data: { ...data, tenant: organization.id },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Menu: saving a dish failed' })
          return { status: 'error', ...menuErrorFrom(error, DISH_FIELDS) }
     }

     revalidatePath(APP_ROUTES.menu)
     return { status: 'idle' }
}

const availabilitySchema = z.object({ id: idSchema, available: z.boolean() })

/** The table's "Available" switch: on = orderable, off = Sold out. Saves at once. */
export async function setDishAvailable(raw: {
     id: number
     available: boolean
}): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getMenuContext()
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
     revalidatePath(APP_ROUTES.menu)
     return { ok: true }
}

/** Delete a dish. */
export async function deleteDish(rawId: number): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getMenuContext()
     const id = idSchema.safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.delete({ collection: 'products', id: id.data, user, overrideAccess: false })
     } catch {
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.menu)
     return { ok: true }
}
