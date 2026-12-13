import 'server-only'

import type { Payload, Where } from 'payload'

import { relationId } from '@/shared/lib/payload'

import { availableIn, menuLimitFor } from '@/modules/core/payload'
import { WEEKDAYS } from '@/modules/tenancy/rules'

import type {
     Category,
     DishBranchPrice,
     Menu,
     MenuBranch,
     MenuCategory,
     MenuDish,
     MenuQuery,
     MenuSummary,
     MenuTab,
     MenuTable,
     Product,
} from '../types'
import { MENU_TABS } from './query'

export type MenuData = {
     /** The restaurant's menus (Lunch, Dinner…), in order */
     menus: MenuSummary[]
     /** How many menus the plan allows (null = no limit) */
     menuLimit: number | null
     /** Categories — only the chosen menu's when ?menu= is set */
     categories: MenuCategory[]
     /** Every category (the menu drawer's "Categories in this menu") */
     allCategories: MenuCategory[]
     dishes: MenuDish[]
     /** Dishes per status tab (within the chosen category and search) */
     tabCounts: Record<MenuTab, number>
     /** All dishes of the restaurant (empty state) */
     totalDishes: number
     /** Every branch, in order (Outlets & prices shows with 2 or more) */
     branches: MenuBranch[]
     /** The outlet the owner works in: shown alone unless ?outlets=all; new items start there */
     outletId: number
}

const TAB_WHERE: Record<MenuTab, Where> = {
     all: {},
     active: { status: { equals: 'active' }, available: { equals: true } },
     soldOut: { status: { equals: 'active' }, available: { equals: false } },
     draft: { status: { equals: 'draft' } },
}

const ids = (list: (number | { id: number })[] | null | undefined) =>
     (list ?? []).map(relationId).filter((id): id is number => id !== undefined)

const toCategory = (c: Category, dishes: number): MenuCategory => ({
     id: c.id,
     name: c.name,
     dishes,
     menus: ids(c.menus),
     status: c.status ?? 'active',
     outlets: ids(c.outlets),
})

/** A database menu → what pages and the guest menu use */
export function toMenu(m: Menu): MenuSummary {
     return {
          id: m.id,
          name: m.name,
          isDefault: m.isDefault ?? false,
          schedule: {
               type: m.schedule?.type ?? 'allDay',
               days: (m.schedule?.days ?? []).filter((d) => WEEKDAYS.includes(d)),
               opens: m.schedule?.opens ?? '',
               closes: m.schedule?.closes ?? '',
          },
     }
}

/**
 * Is this category in the menu? Only the menus ticked on the category (null = no menu filter).
 * A restaurant without menus shows every category; with menus, a category in none is hidden.
 */
export const inMenu = (category: Pick<MenuCategory, 'menus'>, menuId: number | null) =>
     menuId === null || category.menus.includes(menuId)

/** This branch's dining tables, in order, with the menu each always shows */
export async function loadMenuTables(
     payload: Payload,
     organizationId: number,
     outletId: number,
): Promise<MenuTable[]> {
     const { docs } = await payload.find({
          collection: 'tables',
          where: {
               and: [{ tenant: { equals: organizationId } }, { outlet: { equals: outletId } }],
          },
          sort: 'number',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs.map((t) => ({ id: t.id, label: t.label, menu: relationId(t.menu) ?? null }))
}

/** The restaurant's menus in order */
export async function loadMenus(payload: Payload, organizationId: number): Promise<MenuSummary[]> {
     const { docs } = await payload.find({
          collection: 'menus',
          where: { tenant: { equals: organizationId } },
          sort: 'sortOrder',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs.map(toMenu)
}

/** A database dish → what the pages show (shared with the guest menu loader) */
export function toDish(p: Product): MenuDish {
     const photo =
          typeof p.photo === 'object' && p.photo?.url ? { id: p.photo.id, url: p.photo.url } : null
     return {
          id: p.id,
          name: p.name,
          description: p.description ?? null,
          category: relationId(p.category) ?? 0,
          price: p.price,
          status: p.status,
          available: p.available ?? true,
          badge: p.badge ?? 'none',
          prepMinutes: p.prepMinutes ?? null,
          photo,
          optionGroups: (p.optionGroups ?? []).map((g) => ({
               name: g.name,
               type: g.type,
               required: g.required ?? false,
               choices: g.choices.map((c) => ({ name: c.name, priceDelta: c.priceDelta ?? 0 })),
          })),
     }
}

/**
 * Everything the Menu page shows for one restaurant. Call after getMenuContext() has checked the
 * owner: reads with overrideAccess, always filtered by `tenant`. Only the outlet the owner works
 * in — its categories and the dishes it sells (Available in) — unless `query.everywhere`.
 */
export async function loadMenu(
     payload: Payload,
     organization: { id: number; plan?: string | null },
     query: MenuQuery,
     outletId: number,
): Promise<MenuData> {
     const organizationId = organization.id
     const tenant: Where = { tenant: { equals: organizationId } }
     // Independent lookups run together (each is a database round trip)
     const [menus, allCategories, outlets] = await Promise.all([
          loadMenus(payload, organizationId),
          payload.find({
               collection: 'categories',
               where: tenant,
               sort: 'sortOrder',
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
          // Each branch, for the dishes' prices / sold out per branch (decided 2026-12-07)
          payload.find({
               collection: 'outlets',
               where: tenant,
               sort: 'createdAt',
               select: { name: true },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     // An unknown / deleted menu id = all menus
     const menuId = menus.some((m) => m.id === query.menu) ? query.menu : null
     const here = (c: MenuCategory) => query.everywhere || (c.outlets ?? []).includes(outletId)
     const shown = allCategories.docs
          .map((c) => toCategory(c, 0))
          .filter((c) => inMenu(c, menuId) && here(c))
          .map((c) => c.id)
     const filtered = menuId !== null || !query.everywhere
     const inShownCategories: Where | undefined = filtered
          ? { category: { in: shown.length ? shown : [0] } }
          : undefined
     // This outlet: only the dishes it sells (in its categories)
     const sold: Where | undefined = query.everywhere ? undefined : availableIn(outletId)
     const search: Where | undefined = query.q
          ? {
                 or: [
                      { title: { like: query.q } },
                      { 'name.km': { like: query.q } },
                      { 'name.zh': { like: query.q } },
                 ],
            }
          : undefined
     const inCategory: Where | undefined = query.category
          ? { category: { equals: query.category } }
          : undefined
     const base = [tenant, sold, inShownCategories, inCategory, search].filter((w): w is Where =>
          Boolean(w),
     )
     const inScope: Where = { and: [tenant, sold].filter((w): w is Where => Boolean(w)) }

     const [allDishes, dishDocs, counts] = await Promise.all([
          // Only the category of every dish, to count dishes per category
          payload.find({
               collection: 'products',
               where: inScope,
               select: { category: true },
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'products',
               where: { and: [...base, TAB_WHERE[query.tab]] },
               sort: 'sortOrder',
               pagination: false,
               depth: 1,
               overrideAccess: true,
          }),
          Promise.all(
               MENU_TABS.map(
                    async (tab) =>
                         (
                              await payload.count({
                                   collection: 'products',
                                   where: { and: [...base, TAB_WHERE[tab]] },
                                   overrideAccess: true,
                              })
                         ).totalDocs,
               ),
          ),
     ])

     // The shown dishes' prices / sold out per branch
     const overrides = dishDocs.docs.length
          ? await payload.find({
                 collection: 'outlet-product-overrides',
                 where: {
                      ...tenant,
                      product: { in: dishDocs.docs.map((d) => d.id) },
                 },
                 select: { outlet: true, product: true, price: true, soldOut: true },
                 pagination: false,
                 depth: 0,
                 overrideAccess: true,
            })
          : null
     const branchesOf = new Map<number, DishBranchPrice[]>()
     for (const o of overrides?.docs ?? []) {
          const product = relationId(o.product) ?? 0
          const list = branchesOf.get(product) ?? []
          list.push({
               outlet: relationId(o.outlet) ?? 0,
               price: o.price ?? null,
               soldOut: o.soldOut ?? false,
          })
          branchesOf.set(product, list)
     }

     const perCategory = new Map<number, number>()
     for (const d of allDishes.docs) {
          const id = relationId(d.category)
          if (id !== undefined) perCategory.set(id, (perCategory.get(id) ?? 0) + 1)
     }

     return {
          menus,
          menuLimit: menuLimitFor(organization),
          categories: allCategories.docs
               .filter((c) => shown.includes(c.id))
               .map((c) => toCategory(c, perCategory.get(c.id) ?? 0)),
          allCategories: allCategories.docs.map((c) => toCategory(c, perCategory.get(c.id) ?? 0)),
          dishes: dishDocs.docs.map((d) => ({
               ...toDish(d),
               branches: branchesOf.get(d.id) ?? [],
               outlets: ids(d.outlets),
          })),
          tabCounts: {
               all: counts[0] ?? 0,
               active: counts[1] ?? 0,
               soldOut: counts[2] ?? 0,
               draft: counts[3] ?? 0,
          },
          totalDishes: allDishes.totalDocs,
          branches: outlets.docs.map((o) => ({ id: o.id, name: o.name })),
          outletId,
     }
}
