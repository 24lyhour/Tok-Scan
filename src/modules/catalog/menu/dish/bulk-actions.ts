'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { APP_ROUTES } from '@/shared/config/app-routes'

import { getWritableMenuContext } from '../../server/context'
import { menuErrorFrom } from '../../server/errors'
import { isMenuErrorCode, type MenuErrorCode } from '../../validation/errors'
import { idSchema } from '../../validation/id.schema'

/** Most dishes one bulk action may change — a whole menu, never an unbounded list. */
const MAX_BULK = 500

const idsSchema = z.array(idSchema).min(1).max(MAX_BULK)

const bulkSchema = z.discriminatedUnion('action', [
     z.object({ action: z.literal('available'), ids: idsSchema }),
     z.object({ action: z.literal('soldOut'), ids: idsSchema }),
     z.object({ action: z.literal('category'), ids: idsSchema, category: idSchema }),
     z.object({ action: z.literal('delete'), ids: idsSchema }),
])

export type BulkDishAction = z.input<typeof bulkSchema>
export type BulkDishResult = { ok: true; count: number } | { ok: false; error: MenuErrorCode }

/**
 * Products page → ticked dishes: Available, Sold out, Move to a category, or Delete. All or
 * nothing (one transaction): a dish of another restaurant, or a failure on one dish, changes none.
 * The category is checked by the products hook (`categoryInvalid` for another restaurant's).
 */
export async function bulkDishes(raw: BulkDishAction): Promise<BulkDishResult> {
     const { payload, user, canEdit } = await getWritableMenuContext()
     const input = bulkSchema.safeParse(raw)
     if (!canEdit || !input.success) return { ok: false, error: 'generic' }
     const cmd = input.data
     const ids = [...new Set(cmd.ids)]
     const where = { id: { in: ids } }

     const transactionID = await payload.db.beginTransaction()
     const req = transactionID != null ? { transactionID } : undefined
     try {
          const result =
               cmd.action === 'delete'
                    ? await payload.delete({
                           collection: 'products',
                           where,
                           user,
                           overrideAccess: false,
                           req,
                      })
                    : await payload.update({
                           collection: 'products',
                           where,
                           data:
                                cmd.action === 'category'
                                     ? { category: cmd.category }
                                     : { available: cmd.action === 'available' },
                           user,
                           overrideAccess: false,
                           req,
                      })
          // Access hides other restaurants' dishes: fewer docs than ids = not all of them are ours
          if (result.errors.length > 0 || result.docs.length !== ids.length) {
               if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
               const message = result.errors[0]?.message ?? ''
               return { ok: false, error: isMenuErrorCode(message) ? message : 'generic' }
          }
          if (transactionID != null) await payload.db.commitTransaction(transactionID)
     } catch (error) {
          if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
          payload.logger.error({ err: error, msg: 'Menu: a bulk dish action failed' })
          return { ok: false, error: menuErrorFrom(error).formError ?? 'generic' }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true, count: ids.length }
}
