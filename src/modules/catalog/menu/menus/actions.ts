'use server'

import { revalidatePath } from 'next/cache'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { getMenuContext } from '../../server/context'
import { menuErrorFrom } from '../../server/errors'
import { type MenuFormState, validate } from '../../validation/errors'
import { idSchema, optionalIdSchema } from '../../validation/id.schema'
import {
     MENU_FIELDS,
     MENU_LIST_FIELDS,
     type MenuField,
     menuSchema,
} from '../../validation/menu.schema'
import type { DeleteResult } from '../category/actions'

/**
 * Add a menu (no id) or edit one (hidden `id`): name + schedule + default. Owner / admin only.
 * The plan's menu limit is enforced by the collection (free trial / Starter: 3).
 */
export async function saveMenu(
     _prev: MenuFormState<MenuField>,
     formData: FormData,
): Promise<MenuFormState<MenuField>> {
     const { payload, user, organization, canEdit } = await getMenuContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(menuSchema, formValues(formData, MENU_LIST_FIELDS))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const id = optionalIdSchema.safeParse(formData.get('id'))
     if (!id.success) return { status: 'error', formError: 'generic' }

     try {
          if (id.data) {
               const current = await payload.findByID({
                    collection: 'menus',
                    id: id.data,
                    depth: 0,
                    user,
                    overrideAccess: false,
               })
               // The default stays the default until another menu is made the default
               const isDefault = Boolean(current.isDefault) || result.data.isDefault
               await payload.update({
                    collection: 'menus',
                    id: id.data,
                    data: { ...result.data, isDefault },
                    user,
                    overrideAccess: false,
               })
          } else {
               await payload.create({
                    collection: 'menus',
                    data: { ...result.data, tenant: organization.id },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Menu: saving a menu failed' })
          return { status: 'error', ...menuErrorFrom(error, MENU_FIELDS) }
     }

     revalidatePath(APP_ROUTES.menu, 'layout')
     return { status: 'idle' }
}

/** Delete a menu. Its categories stay (in the other menus they're ticked in, or in every menu). */
export async function deleteMenu(rawId: number): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getMenuContext()
     const id = idSchema.safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.delete({ collection: 'menus', id: id.data, user, overrideAccess: false })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Menu: deleting a menu failed' })
          return { ok: false, error: menuErrorFrom(error).formError ?? 'generic' }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true }
}

/** Make this menu the default (shown when no schedule matches); the old default is cleared. */
export async function makeDefaultMenu(rawId: number): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getMenuContext()
     const id = idSchema.safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.update({
               collection: 'menus',
               id: id.data,
               data: { isDefault: true },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Menu: making a menu the default failed' })
          return { ok: false, error: menuErrorFrom(error).formError ?? 'generic' }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true }
}
