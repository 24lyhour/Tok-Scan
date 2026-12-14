'use server'

import { revalidatePath } from 'next/cache'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { getWritableMenuContext } from '../../server/context'
import { menuErrorFrom } from '../../server/errors'
import {
     CATEGORY_FIELDS,
     CATEGORY_LIST_FIELDS,
     type CategoryField,
     categorySchema,
} from '../../validation/category.schema'
import { type MenuErrorCode, type MenuFormState, validate } from '../../validation/errors'
import { idSchema, optionalIdSchema } from '../../validation/id.schema'

/** Add a category (no id) or rename one (hidden `id`). Owner / admin only. */
export async function saveCategory(
     _prev: MenuFormState<CategoryField>,
     formData: FormData,
): Promise<MenuFormState<CategoryField>> {
     const { payload, user, organization, outlet, canEdit } = await getWritableMenuContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(categorySchema, formValues(formData, CATEGORY_LIST_FIELDS))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const id = optionalIdSchema.safeParse(formData.get('id'))
     if (!id.success) return { status: 'error', formError: 'generic' }
     // With menus, a category must be in at least one (else guests would never see it)
     if (result.data.menus.length === 0) {
          const { totalDocs } = await payload.count({
               collection: 'menus',
               where: { tenant: { equals: organization.id } },
               overrideAccess: true,
          })
          if (totalDocs > 0) return { status: 'error', fieldErrors: { menus: 'menusRequired' } }
     }

     // Available in: as ticked; not posted (one outlet) → unchanged, a new one → this outlet only
     const { outlets, ...fields } = result.data
     try {
          if (id.data) {
               await payload.update({
                    collection: 'categories',
                    id: id.data,
                    data: outlets === undefined ? fields : { ...fields, outlets },
                    user,
                    overrideAccess: false,
               })
          } else {
               await payload.create({
                    collection: 'categories',
                    data: { ...fields, outlets: outlets ?? [outlet.id], tenant: organization.id },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Menu: saving a category failed' })
          return { status: 'error', ...menuErrorFrom(error, CATEGORY_FIELDS) }
     }

     revalidatePath(APP_ROUTES.menu, 'layout')
     return { status: 'idle' }
}

export type DeleteResult = { ok: true } | { ok: false; error: MenuErrorCode }

/** Delete a category — refused while it still has dishes (collection hook). */
export async function deleteCategory(rawId: number): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getWritableMenuContext()
     const id = idSchema.safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.delete({
               collection: 'categories',
               id: id.data,
               user,
               overrideAccess: false,
          })
     } catch (error) {
          return { ok: false, error: menuErrorFrom(error).formError ?? 'generic' }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true }
}
