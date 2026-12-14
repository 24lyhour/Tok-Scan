'use server'

import { revalidatePath } from 'next/cache'
import type { Payload } from 'payload'

import { APP_ROUTES } from '@/shared/config/app-routes'
import { toTranslatedText } from '@/shared/i18n/translated-text'

import { uploadMedia } from '@/modules/core/payload'
import { imageFileField } from '@/shared/lib/validation'

import { PHOTO_TYPES, PRODUCT_LIMITS } from '../../collections/products/constants'
import { idSchema } from '../../validation/id.schema'
import { getWritableMenuContext, type MenuContext } from '../../server/context'
import { importFileKind, importHeadings, readTable } from './file'
import {
     IMPORT_LIMITS,
     type ImportDish,
     type ImportPlan,
     type ImportProblem,
     planImport,
     readImportRows,
     sameText,
} from './rows'

export type ImportFileError =
     'fileType' | 'fileSize' | 'tooMany' | 'noColumns' | 'empty' | 'generic'

/** What the preview shows: what will be added, what is skipped, which rows have a mistake */
export type ImportPreview = {
     dishes: number
     newCategories: string[]
     skipped: ImportPlan['skipped']
     problems: ImportProblem[]
     /** The photo paths the new dishes name (found in the .zip by the browser) */
     photos: string[]
     /** The photo paths of dishes already on the menu without a photo — they get it */
     existingPhotos: string[]
     /** The first dishes, to see the file was read right */
     sample: { row: number; category: string; name: string; price: number }[]
}

type Checked =
     | { ok: true; plan: ImportPlan; problems: ImportProblem[] }
     | { ok: false; error: ImportFileError }

/** The file → its dishes, checked against the menu as it is now (nothing saved) */
async function check(ctx: MenuContext, formData: FormData): Promise<Checked> {
     const file = formData.get('file')
     if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'empty' }
     const kind = importFileKind(file)
     if (!kind) return { ok: false, error: 'fileType' }
     if (file.size > IMPORT_LIMITS.bytes) return { ok: false, error: 'fileSize' }

     let table: string[][]
     try {
          table = await readTable(file, kind)
     } catch {
          return { ok: false, error: 'fileType' }
     }
     const { dishes, problems, found } = readImportRows(table, await importHeadings())
     if (!found) return { ok: false, error: 'noColumns' }
     if (dishes.length + problems.length === 0) return { ok: false, error: 'empty' }
     if (dishes.length + problems.length > IMPORT_LIMITS.rows)
          return { ok: false, error: 'tooMany' }

     const { payload, user, organization } = ctx
     const read = { depth: 0, pagination: false, user, overrideAccess: false } as const
     const [categories, products] = await Promise.all([
          payload.find({
               collection: 'categories',
               where: { tenant: { equals: organization.id } },
               select: { name: true },
               ...read,
          }),
          payload.find({
               collection: 'products',
               where: { tenant: { equals: organization.id } },
               select: { name: true, category: true, photo: true },
               ...read,
          }),
     ])
     const plan = planImport(dishes, {
          categories: categories.docs.map((c) => ({ id: c.id, name: c.name.en })),
          dishes: products.docs.map((p) => ({
               id: p.id,
               category: typeof p.category === 'number' ? p.category : p.category.id,
               name: p.name.en,
               hasPhoto: p.photo != null,
          })),
     })
     return { ok: true, plan, problems }
}

/** Import from Excel → Check: what the file would add. Owner / managers (Edit menu & prices). */
export async function previewMenuImport(
     formData: FormData,
): Promise<{ ok: true; preview: ImportPreview } | { ok: false; error: ImportFileError }> {
     const ctx = await getWritableMenuContext()
     if (!ctx.canEdit) return { ok: false, error: 'generic' }
     const checked = await check(ctx, formData)
     if (!checked.ok) return checked
     const { plan, problems } = checked
     return {
          ok: true,
          preview: {
               dishes: plan.dishes.length,
               newCategories: plan.newCategories,
               skipped: plan.skipped,
               problems,
               photos: plan.dishes.flatMap((d) => (d.photo ? [d.photo] : [])),
               existingPhotos: plan.photosForExisting.map((p) => p.path),
               sample: plan.dishes.slice(0, 8).map((d) => ({
                    row: d.row,
                    category: d.category,
                    name: d.name.en,
                    price: d.price,
               })),
          },
     }
}

/**
 * Import from Excel → Import: the file is checked again (the menu may have changed since the
 * preview), then the new categories and every dish are saved in ONE database transaction — all of
 * them or none. New categories go into the default menu (with menus), so guests see them. Returns
 * the photos to send next: the new dishes', and those of dishes already on the menu without one.
 */
export async function importMenu(
     formData: FormData,
): Promise<
     | { ok: true; count: number; photos: { product: number; path: string }[] }
     | { ok: false; error: ImportFileError }
> {
     const ctx = await getWritableMenuContext()
     if (!ctx.canEdit) return { ok: false, error: 'generic' }
     const checked = await check(ctx, formData)
     if (!checked.ok) return checked
     const { plan } = checked
     if (plan.dishes.length === 0 && plan.photosForExisting.length === 0)
          return { ok: false, error: 'empty' }
     // Only photos for dishes already on the menu: nothing to save here
     if (plan.dishes.length === 0) return { ok: true, count: 0, photos: plan.photosForExisting }

     const { payload, user, organization } = ctx
     const transactionID = await payload.db.beginTransaction()
     const req = transactionID != null ? { transactionID } : undefined
     let photos: { product: number; path: string }[]
     try {
          photos = await saveAll(
               payload,
               { user, organizationId: organization.id, outletId: ctx.outlet.id, req },
               plan,
          )
          if (transactionID != null) await payload.db.commitTransaction(transactionID)
     } catch (error) {
          if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
          payload.logger.error({ err: error, msg: 'Menu: importing dishes failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true, count: plan.dishes.length, photos: [...photos, ...plan.photosForExisting] }
}

async function saveAll(
     payload: Payload,
     {
          user,
          organizationId,
          outletId,
          req,
     }: {
          user: MenuContext['user']
          organizationId: number
          /** Imported here: new dishes and categories are in this outlet (Available in) */
          outletId: number
          req: { transactionID: string | number } | undefined
     },
     plan: ImportPlan,
) {
     const write = { user, overrideAccess: false, depth: 0, req } as const
     const { docs: menus } = await payload.find({
          collection: 'menus',
          where: { tenant: { equals: organizationId }, isDefault: { equals: true } },
          select: { isDefault: true },
          limit: 1,
          ...write,
     })
     const defaultMenu = menus[0]?.id

     const { docs: categories } = await payload.find({
          collection: 'categories',
          where: { tenant: { equals: organizationId } },
          select: { name: true, outlets: true },
          pagination: false,
          ...write,
     })
     const idOf = new Map(categories.map((c) => [sameText(c.name.en), c.id]))

     // An existing category of another outlet that gets dishes here: now in this outlet too
     const used = new Set(plan.dishes.map((d) => sameText(d.category)))
     for (const c of categories) {
          const outlets = (c.outlets ?? []).map((o) => (typeof o === 'number' ? o : o.id))
          if (!used.has(sameText(c.name.en)) || outlets.includes(outletId)) continue
          await payload.update({
               collection: 'categories',
               id: c.id,
               data: { outlets: [...outlets, outletId] },
               ...write,
          })
     }

     for (const name of plan.newCategories) {
          const created = await payload.create({
               collection: 'categories',
               data: {
                    tenant: organizationId,
                    name: toTranslatedText(name),
                    status: 'active',
                    outlets: [outletId],
                    ...(defaultMenu ? { menus: [defaultMenu] } : {}),
               },
               ...write,
          })
          idOf.set(sameText(name), created.id)
     }

     const photos: { product: number; path: string }[] = []
     for (const dish of plan.dishes) {
          const created = await payload.create({
               collection: 'products',
               data: {
                    ...productData(dish, organizationId, idOf.get(sameText(dish.category))!),
                    outlets: [outletId],
               },
               ...write,
          })
          if (dish.photo) photos.push({ product: created.id, path: dish.photo })
     }
     return photos
}

const photoField = imageFileField({
     maxBytes: PRODUCT_LIMITS.photoBytes,
     types: PHOTO_TYPES,
     sizeCode: 'photoSize',
     typeCode: 'photoType',
})

/**
 * Import → the photos, after the dishes are saved: the browser sends each photo from the .zip on its
 * own (Vercel takes at most 4.5 MB a request), for a dish of this restaurant that has none yet —
 * into the media library, then onto the dish. A photo that fails leaves its dish without one.
 */
export async function attachImportedPhoto(formData: FormData): Promise<{ ok: boolean }> {
     const { payload, user, organization, canEdit } = await getWritableMenuContext()
     const id = idSchema.safeParse(formData.get('product'))
     const file = photoField.safeParse(formData.get('file'))
     if (!canEdit || !id.success || !file.success || !file.data) return { ok: false }
     try {
          const product = await payload.findByID({
               collection: 'products',
               id: id.data,
               depth: 0,
               user,
               overrideAccess: false,
          })
          const tenant = typeof product.tenant === 'number' ? product.tenant : product.tenant?.id
          if (tenant !== organization.id || product.photo) return { ok: false }
          const photo = await uploadMedia(payload, {
               file: file.data,
               alt: product.name.en,
               tenant: organization.id,
               user,
          })
          await payload.update({
               collection: 'products',
               id: product.id,
               data: { photo },
               depth: 0,
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Menu import: adding a photo failed' })
          return { ok: false }
     }
     revalidatePath(APP_ROUTES.menu, 'layout')
     return { ok: true }
}

const productData = (dish: ImportDish, tenant: number, category: number) => ({
     tenant,
     category,
     name: toTranslatedText(dish.name.en, dish.name.km, dish.name.zh),
     description: toTranslatedText(dish.description.en, dish.description.km, dish.description.zh),
     price: dish.price,
     prepMinutes: dish.prepMinutes,
     available: true,
     status: 'active' as const,
     badge: 'none' as const,
     optionGroups: [],
})
