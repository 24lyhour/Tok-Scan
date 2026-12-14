'use server'

import { revalidatePath } from 'next/cache'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'
import { formValues } from '@/shared/lib/validation'

import { type RecipeFormState, validate } from '../../validation/recipe.errors'
import { RECIPE_LIST_FIELDS, type RecipeField, recipeSchema } from '../../validation/recipe.schema'

/**
 * Save a dish's recipe (Module 17 spec §3.8): its lines replace the old ones; no lines → no recipe.
 * Whoever may edit the menu (owner, manager — spec §5). The dish and every stock item must belong to
 * this organization (stock items in use).
 */
export async function saveRecipe(
     _prev: RecipeFormState<RecipeField>,
     formData: FormData,
): Promise<RecipeFormState<RecipeField>> {
     const { payload, user, organization, canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }
     const result = validate(recipeSchema, formValues(formData, RECIPE_LIST_FIELDS))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const { product, lines } = result.data

     try {
          const [dish, items, existing] = await Promise.all([
               payload
                    .findByID({
                         collection: 'products',
                         id: product,
                         depth: 0,
                         overrideAccess: true,
                    })
                    .catch(() => null),
               lines.length
                    ? payload.find({
                           collection: 'stock-items',
                           where: {
                                tenant: { equals: organization.id },
                                status: { not_equals: 'archived' },
                                id: { in: lines.map((l) => l.item) },
                           },
                           pagination: false,
                           depth: 0,
                           overrideAccess: true,
                      })
                    : null,
               payload.find({
                    collection: 'recipes',
                    where: { tenant: { equals: organization.id }, product: { equals: product } },
                    limit: 1,
                    pagination: false,
                    depth: 0,
                    user,
                    overrideAccess: false,
               }),
          ])
          if (!dish || relationId(dish.tenant) !== organization.id) {
               return { status: 'error', formError: 'notFound' }
          }
          if (items && items.docs.length !== lines.length) {
               return { status: 'error', fieldErrors: { lines: 'notFound' } }
          }
          const recipe = existing.docs[0]
          if (lines.length === 0) {
               if (recipe) {
                    await payload.delete({
                         collection: 'recipes',
                         id: recipe.id,
                         user,
                         overrideAccess: false,
                    })
               }
          } else if (recipe) {
               await payload.update({
                    collection: 'recipes',
                    id: recipe.id,
                    data: { lines },
                    user,
                    overrideAccess: false,
               })
          } else {
               await payload.create({
                    collection: 'recipes',
                    data: { tenant: organization.id, product, lines },
                    user,
                    overrideAccess: false,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Recipes: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.inventoryRecipes)
     return { status: 'idle' }
}
