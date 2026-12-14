'use server'

import { revalidatePath } from 'next/cache'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { placeOnFloor } from '@/shared/components/seat-layers/geometry'

import { TABLE_DEFAULTS } from '../collections/tables/constants'
import { getWritableTablesContext } from '../server/context'
import { isOwnMenu } from '../server/menus'
import { type TablesErrorCode, type TablesFormState, validate } from '../validation/errors'
import { idSchema, positionSchema } from '../validation/position.schema'
import { type TableField, tableSchema } from '../validation/table.schema'

/** One table of this outlet, as the signed-in user may see it (null = not theirs / not here) */
async function findOutletTable(id: number, outletId: number) {
     const { payload, user } = await getWritableTablesContext()
     const { docs } = await payload.find({
          collection: 'tables',
          where: { id: { equals: id }, outlet: { equals: outletId } },
          limit: 1,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs[0] ?? null
}

export type MoveResult = { ok: true } | { ok: false; error: TablesErrorCode }

/**
 * A table was dragged on the floor plan: save where it now stands. Owner / admin only, and only
 * a table of the outlet being viewed (the `where` below) — access rules check the organization.
 */
export async function moveTable(input: unknown): Promise<MoveResult> {
     const { payload, user, outlet, canEdit } = await getWritableTablesContext()
     const parsed = positionSchema.safeParse(input)
     if (!canEdit || !parsed.success) return { ok: false, error: 'generic' }
     const { id, x, y, rotation } = parsed.data

     try {
          const table = await findOutletTable(id, outlet.id)
          if (!table) return { ok: false, error: 'generic' }
          // Never trust the browser: snap, and keep the turned table inside the room
          const floor = placeOnFloor({ x, y }, table.shape ?? TABLE_DEFAULTS.shape, rotation)
          const { docs } = await payload.update({
               collection: 'tables',
               where: { id: { equals: id }, outlet: { equals: outlet.id } },
               data: { floor, rotation },
               user,
               overrideAccess: false,
          })
          if (docs.length === 0) return { ok: false, error: 'generic' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Tables: moving a table failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.tables)
     return { ok: true }
}

/**
 * The floor plan drawer: change a table's zone, seats, shape, turn and menu. Owner / admin only.
 * A new shape or turn changes the table's size: its spot is fitted back inside the room.
 */
export async function saveTable(
     _prev: TablesFormState<TableField>,
     formData: FormData,
): Promise<TablesFormState<TableField>> {
     const { payload, user, organization, outlet, canEdit } = await getWritableTablesContext()
     const id = idSchema.safeParse(formData.get('id'))
     if (!canEdit || !id.success) return { status: 'error', formError: 'generic' }

     const result = validate(tableSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     if (!(await isOwnMenu(payload, organization.id, result.data.menu))) {
          return { status: 'error', fieldErrors: { menu: 'menuInvalid' } }
     }

     try {
          const table = await findOutletTable(id.data, outlet.id)
          if (!table) return { status: 'error', formError: 'generic' }
          const { x, y } = table.floor ?? {}
          const floor =
               typeof x === 'number' && typeof y === 'number'
                    ? placeOnFloor({ x, y }, result.data.shape, result.data.rotation)
                    : undefined
          const { docs } = await payload.update({
               collection: 'tables',
               where: { id: { equals: id.data }, outlet: { equals: outlet.id } },
               data: { ...result.data, ...(floor ? { floor } : {}) },
               user,
               overrideAccess: false,
          })
          if (docs.length === 0) return { status: 'error', formError: 'generic' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Tables: saving a table failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.tables)
     // The menu drawer (Menu Management) lists which tables show each menu
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { status: 'idle' }
}
