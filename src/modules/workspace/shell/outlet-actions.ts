'use server'

import { cookies } from 'next/headers'
import type { Payload } from 'payload'
import { z } from 'zod'

import { addOutletTo, availableIn, limitsNow } from '@/modules/core/payload'
import { newQrKey } from '@/modules/tables/rules'
import {
     ACTIVE_OUTLET_COOKIE,
     ACTIVE_OUTLET_MAX_AGE,
     getOrgContext,
     getWritableOrgContext,
     type OrgContext,
} from '@/modules/tenancy'
import { OUTLET_LIMITS } from '@/modules/tenancy/rules'
import type { Outlet } from '@/payload-types'
import type { TranslatedText } from '@/shared/i18n/translated-text'
import { relationId } from '@/shared/lib/payload'
import { optionalText, requiredText } from '@/shared/lib/validation'

export type OutletActionError =
     'denied' | 'notFound' | 'limit' | 'tableLimit' | 'invalid' | 'failed'
type Result = { ok: true; name: string } | { ok: false; error: OutletActionError }

/** Remember the outlet the owner works in (the switcher; spec §6.1 `tok-outlet`) */
async function rememberOutlet(id: number) {
     ;(await cookies()).set(ACTIVE_OUTLET_COOKIE, String(id), {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: ACTIVE_OUTLET_MAX_AGE,
     })
}

/**
 * The owner / an admin in their own browser — never a shared staff device (its branch is fixed).
 * `writable`: refused once the plan is locked (switching outlets stays open: it changes nothing).
 */
async function ownerContext({ writable = false } = {}) {
     const ctx = writable ? await getWritableOrgContext() : await getOrgContext()
     return ctx.canSetUp ? ctx : null
}

/** Switcher → work in another outlet of this organization (every page then shows that outlet) */
export async function switchOutlet(input: unknown): Promise<Result> {
     const ctx = await ownerContext()
     if (!ctx) return { ok: false, error: 'denied' }
     const parsed = z.object({ outlet: z.number().int().positive() }).safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalid' }

     const { docs } = await ctx.payload.find({
          collection: 'outlets',
          where: {
               id: { equals: parsed.data.outlet },
               tenant: { equals: ctx.organization.id },
               status: { not_equals: 'archived' },
          },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const outlet = docs[0]
     if (!outlet) return { ok: false, error: 'notFound' }
     await rememberOutlet(outlet.id)
     return { ok: true, name: outlet.name }
}

/* ───────── Create outlet ───────── */

/** What the outlet the owner works in has, that a new outlet may take (the "Copy from" ticks) */
export type OutletCopyOptions = {
     from: string
     categories: { id: number; name: TranslatedText; dishes: number }[]
     dishes: number
     prices: number
     stockItems: number
     stockLocations: number
     tables: number
}

/** The current outlet's categories, dishes, prices, stock items, locations and tables */
async function copyable(payload: Payload, ctx: OrgContext) {
     const tenant = { tenant: { equals: ctx.organization.id } }
     const here = availableIn(ctx.outlet.id)
     const branch = { ...tenant, outlet: { equals: ctx.outlet.id } }
     const read = { pagination: false, depth: 0, overrideAccess: true } as const
     const [categories, dishes, prices, stockItems, stockLocations, tables] = await Promise.all([
          payload.find({
               collection: 'categories',
               where: { ...tenant, ...here },
               sort: 'sortOrder',
               select: { name: true },
               ...read,
          }),
          payload.find({
               collection: 'products',
               where: { ...tenant, ...here },
               select: { category: true },
               ...read,
          }),
          payload.find({ collection: 'outlet-product-overrides', where: branch, ...read }),
          payload.find({
               collection: 'stock-items',
               where: { ...tenant, ...here, status: { not_equals: 'archived' } },
               select: {},
               ...read,
          }),
          payload.find({
               collection: 'stock-locations',
               where: { ...branch, status: { not_equals: 'archived' } },
               sort: 'createdAt',
               ...read,
          }),
          payload.find({ collection: 'tables', where: branch, sort: 'number', ...read }),
     ])
     return { categories, dishes, prices, stockItems, stockLocations, tables }
}

/** Create outlet → the "Copy from <outlet>" list: what can be ticked, with counts */
export async function outletCopyOptions(): Promise<
     { ok: true; options: OutletCopyOptions } | { ok: false; error: OutletActionError }
> {
     const ctx = await ownerContext()
     if (!ctx) return { ok: false, error: 'denied' }
     const c = await copyable(ctx.payload, ctx)
     const perCategory = new Map<number, number>()
     for (const d of c.dishes.docs) {
          const id = relationId(d.category)
          if (id !== undefined) perCategory.set(id, (perCategory.get(id) ?? 0) + 1)
     }
     return {
          ok: true,
          options: {
               from: ctx.outlet.name,
               categories: c.categories.docs.map((x) => ({
                    id: x.id,
                    name: x.name,
                    dishes: perCategory.get(x.id) ?? 0,
               })),
               dishes: c.dishes.docs.length,
               prices: c.prices.docs.length,
               stockItems: c.stockItems.docs.length,
               stockLocations: c.stockLocations.docs.length,
               tables: c.tables.docs.length,
          },
     }
}

const newOutletSchema = z.object({
     name: requiredText(OUTLET_LIMITS.name),
     address: optionalText(OUTLET_LIMITS.address),
     phone: optionalText(30),
     /** Copy from the current outlet — only what is ticked (nothing by default) */
     copy: z.object({
          settings: z.boolean(),
          /** The categories ticked (the new outlet's menu has them) */
          categories: z.array(z.number().int().positive()).max(1000),
          /** Their dishes, as sold at the current outlet */
          dishes: z.boolean(),
          /** The current outlet's own prices of those dishes */
          prices: z.boolean(),
          stockItems: z.boolean(),
          stockLocations: z.boolean(),
          tables: z.boolean(),
     }),
})

export type NewOutletInput = z.input<typeof newOutletSchema>

/** Settings → what the new outlet takes from the current one (unticked: tok-scan's defaults) */
function copiedSettings(from: Outlet) {
     const c = from.currency
     return {
          currency: {
               primary: c?.primary ?? undefined,
               secondary: c?.secondary ?? undefined,
               exchangeRate: c?.exchangeRate ?? undefined,
               rateMode: c?.rateMode ?? undefined,
               rateRounding: c?.rateRounding ?? undefined,
               rateAdjust: c?.rateAdjust ?? undefined,
          },
          taxes: from.taxes ?? undefined,
          vatTin: from.vatTin ?? undefined,
          openingHours: from.openingHours ?? undefined,
          shiftMode: from.shiftMode ?? undefined,
          shifts: (from.shifts ?? []).map(({ id: _id, ...shift }) => shift),
          kitchenDisplay: from.kitchenDisplay ?? undefined,
          posTables: from.posTables ?? undefined,
          guestPayFirst: from.guestPayFirst ?? undefined,
     }
}

/**
 * Switcher → "Create outlet": a new branch named by the owner, up to the plan's outlet limit (also
 * enforced by the outlets collection). It takes from the outlet the owner works in ONLY what was
 * ticked — settings, menu categories, their dishes and prices, stock items, stock locations (empty),
 * tables (new QR codes) — all in one transaction. Staff are never copied (each PIN is per outlet).
 * The owner then works in the new outlet.
 */
export async function createOutlet(input: unknown): Promise<Result> {
     const ctx = await ownerContext({ writable: true })
     if (!ctx) return { ok: false, error: 'denied' }
     const parsed = newOutletSchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalid' }
     const { name, address, phone, copy } = parsed.data
     const { payload, organization, outlet: current } = ctx

     const { limits } = await limitsNow(payload, organization)
     const c = await copyable(payload, ctx)
     if (limits) {
          const count = (collection: 'outlets' | 'tables') =>
               payload
                    .count({
                         collection,
                         where: { tenant: { equals: organization.id } },
                         overrideAccess: true,
                    })
                    .then((r) => r.totalDocs)
          const [outlets, tables] = await Promise.all([count('outlets'), count('tables')])
          if (outlets >= limits.outlets) return { ok: false, error: 'limit' }
          if (copy.tables && tables + c.tables.docs.length > limits.tables) {
               return { ok: false, error: 'tableLimit' }
          }
     }

     // Only categories the current outlet has; dishes only in those, as sold there
     const categoryIds = c.categories.docs
          .map((x) => x.id)
          .filter((id) => copy.categories.includes(id))
     const dishIds = copy.dishes
          ? c.dishes.docs
                 .filter((d) => categoryIds.includes(relationId(d.category) ?? 0))
                 .map((d) => d.id)
          : []

     const transactionID = await payload.db.beginTransaction()
     const req = transactionID != null ? { transactionID } : undefined
     const write = { depth: 0, overrideAccess: true, req } as const
     try {
          const created = await payload.create({
               collection: 'outlets',
               data: {
                    ...(copy.settings ? copiedSettings(current) : {}),
                    name,
                    address,
                    phone: phone || undefined,
                    tenant: organization.id,
               },
               ...write,
          })
          const into = { organizationId: organization.id, outletId: created.id }
          await addOutletTo(payload, req, { ...into, collection: 'categories', ids: categoryIds })
          await addOutletTo(payload, req, { ...into, collection: 'products', ids: dishIds })
          if (copy.prices) {
               for (const p of c.prices.docs) {
                    const product = relationId(p.product)
                    if (!product || !dishIds.includes(product) || p.price == null) continue
                    await payload.create({
                         collection: 'outlet-product-overrides',
                         data: {
                              tenant: organization.id,
                              outlet: created.id,
                              product,
                              price: p.price,
                         },
                         ...write,
                    })
               }
          }
          if (copy.stockItems) {
               await addOutletTo(payload, req, {
                    ...into,
                    collection: 'stock-items',
                    ids: c.stockItems.docs.map((x) => x.id),
               })
          }
          if (copy.stockLocations) {
               // The same places (Store room, Kitchen…) — empty: stock is counted per outlet
               for (const l of c.stockLocations.docs) {
                    await payload.create({
                         collection: 'stock-locations',
                         data: {
                              tenant: organization.id,
                              outlet: created.id,
                              name: l.name,
                              kind: l.kind,
                              salesDefault: l.salesDefault ?? false,
                         },
                         ...write,
                    })
               }
          }
          if (copy.tables) {
               // The same floor plan, each table with a NEW secret QR key (printed codes stay theirs)
               for (const t of c.tables.docs) {
                    await payload.create({
                         collection: 'tables',
                         data: {
                              tenant: organization.id,
                              outlet: created.id,
                              label: t.label,
                              number: t.number,
                              zone: t.zone,
                              seats: t.seats,
                              shape: t.shape,
                              rotation: t.rotation,
                              floor: t.floor,
                              menu: relationId(t.menu) ?? null,
                              active: t.active,
                              qrKey: newQrKey(),
                         },
                         ...write,
                    })
               }
          }
          if (transactionID != null) await payload.db.commitTransaction(transactionID)
          await rememberOutlet(created.id)
          return { ok: true, name: created.name }
     } catch (error) {
          if (transactionID != null) await payload.db.rollbackTransaction(transactionID)
          payload.logger.error({ err: error, msg: '[workspace] createOutlet failed' })
          return { ok: false, error: 'failed' }
     }
}
