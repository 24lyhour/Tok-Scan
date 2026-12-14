'use server'

import { revalidatePath } from 'next/cache'

import { APP_ROUTES } from '@/shared/config/app-routes'

import { getWritableTablesContext } from '../server/context'
import { isOwnMenu } from '../server/menus'
import type { TablesErrorCode } from '../validation/errors'
import { assignMenuSchema } from '../validation/menu.schema'

export type AssignResult = { ok: true; count: number } | { ok: false; error: TablesErrorCode }

/**
 * "Assign menu" on the QR codes tab: give one table (its card) or many (ticked cards, a whole zone)
 * a menu, or Auto (null). The QR codes don't change. Owner / admin only, only this outlet's tables
 * (the `where`), only this restaurant's menus.
 */
export async function assignMenu(input: unknown): Promise<AssignResult> {
     const { payload, user, organization, outlet, canEdit } = await getWritableTablesContext()
     const parsed = assignMenuSchema.safeParse(input)
     if (!canEdit || !parsed.success) return { ok: false, error: 'generic' }
     const { tableIds, menu } = parsed.data
     if (!(await isOwnMenu(payload, organization.id, menu)))
          return { ok: false, error: 'menuInvalid' }

     try {
          const { docs, errors } = await payload.update({
               collection: 'tables',
               where: { id: { in: tableIds }, outlet: { equals: outlet.id } },
               data: { menu },
               user,
               overrideAccess: false,
          })
          // A bulk update reports each failed table instead of throwing
          if (errors.length > 0 || docs.length === 0) {
               payload.logger.error({ errors, msg: 'Tables: assigning a menu failed' })
               return { ok: false, error: 'generic' }
          }
          revalidatePath(APP_ROUTES.tables)
          // The menu drawer (Menu Management) lists which tables show each menu
          revalidatePath(APP_ROUTES.menu, 'layout')
          return { ok: true, count: docs.length }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Tables: assigning a menu failed' })
          return { ok: false, error: 'generic' }
     }
}
