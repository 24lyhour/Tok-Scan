'use server'

import { revalidatePath } from 'next/cache'
import { commitTransaction, createLocalReq, initTransaction, killTransaction } from 'payload'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'
import { formValues } from '@/shared/lib/validation'

import { getWritableMenuContext } from '../../server/context'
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
import { NEW_MENU, planCategoryMenus, planTableMenus } from './plan'

/**
 * Add a menu (no id) or edit one (hidden `id`): name, schedule, default — and, when the form shows
 * them, the categories in it and the dining tables that always show it. Owner / admin only.
 * The plan's menu limit is enforced by the collection (free trial / Starter: 3).
 */
export async function saveMenu(
     _prev: MenuFormState<MenuField>,
     formData: FormData,
): Promise<MenuFormState<MenuField>> {
     const { payload, user, organization, outlet, canEdit } = await getWritableMenuContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(menuSchema, formValues(formData, MENU_LIST_FIELDS))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const id = optionalIdSchema.safeParse(formData.get('id'))
     if (!id.success) return { status: 'error', formError: 'generic' }
     const { menu, categories: wantedCategories, tables: wantedTables } = result.data
     // Only sync what the form showed (an empty list from a hidden section must not untick all)
     const syncCategories = formData.get('assignCategories') === 'on'
     const syncTables = formData.get('assignTables') === 'on'

     const tenant = { tenant: { equals: organization.id } }
     const [categoryDocs, tableDocs] = await Promise.all([
          syncCategories
               ? payload.find({
                      collection: 'categories',
                      where: tenant,
                      pagination: false,
                      depth: 0,
                      overrideAccess: true,
                 })
               : null,
          syncTables
               ? payload.find({
                      collection: 'tables',
                      where: { and: [tenant, { outlet: { equals: outlet.id } }] },
                      pagination: false,
                      depth: 0,
                      overrideAccess: true,
                 })
               : null,
     ])
     const ids = (list: readonly (number | { id: number })[] | null | undefined) =>
          (list ?? []).map((x) => relationId(x)).filter((x): x is number => x !== undefined)
     const categoryUpdates = planCategoryMenus(
          (categoryDocs?.docs ?? []).map((c) => ({ id: c.id, menus: ids(c.menus) })),
          id.data ?? NEW_MENU,
          wantedCategories,
     )
     const tables = (tableDocs?.docs ?? []).map((t) => ({
          id: t.id,
          menu: relationId(t.menu) ?? null,
     }))
     // Only this branch's tables
     if (wantedTables.some((t) => !tables.some((x) => x.id === t))) {
          return { status: 'error', formError: 'generic' }
     }

     // All or nothing: the menu, its categories and its tables are saved in one transaction
     const req = await createLocalReq({ user }, payload)
     const inTransaction = await initTransaction(req)
     try {
          let menuId: number
          if (id.data) {
               const current = await payload.findByID({
                    collection: 'menus',
                    id: id.data,
                    depth: 0,
                    req,
                    overrideAccess: false,
               })
               // The default stays the default until another menu is made the default
               const isDefault = Boolean(current.isDefault) || menu.isDefault
               await payload.update({
                    collection: 'menus',
                    id: id.data,
                    data: { ...menu, isDefault },
                    req,
                    overrideAccess: false,
               })
               menuId = id.data
          } else {
               const created = await payload.create({
                    collection: 'menus',
                    data: { ...menu, tenant: organization.id },
                    req,
                    overrideAccess: false,
               })
               menuId = created.id
          }
          for (const update of categoryUpdates) {
               await payload.update({
                    collection: 'categories',
                    id: update.id,
                    data: { menus: update.menus.map((m) => (m === NEW_MENU ? menuId : m)) },
                    req,
                    overrideAccess: false,
               })
          }
          if (syncTables) {
               for (const table of planTableMenus(tables, menuId, wantedTables)) {
                    await payload.update({
                         collection: 'tables',
                         id: table.id,
                         data: { menu: table.menu },
                         req,
                         overrideAccess: false,
                    })
               }
          }
          if (inTransaction) await commitTransaction(req)
     } catch (error) {
          if (inTransaction) await killTransaction(req)
          payload.logger.error({ err: error, msg: 'Menu: saving a menu failed' })
          return { status: 'error', ...menuErrorFrom(error, MENU_FIELDS) }
     }

     revalidatePath(APP_ROUTES.menu, 'layout')
     revalidatePath(APP_ROUTES.tables)
     return { status: 'idle' }
}

/** Delete a menu. Its categories stay (in the other menus they're ticked in, or in every menu). */
export async function deleteMenu(rawId: number): Promise<DeleteResult> {
     const { payload, user, canEdit } = await getWritableMenuContext()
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
     const { payload, user, canEdit } = await getWritableMenuContext()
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
