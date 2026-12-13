/**
 * Menu types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collections' constants.ts, form types from validation/.
 */
import type { Category, Menu, Product } from '@/payload-types'

import type { CategoryStatus } from '../collections/categories/constants'
import type { ProductBadge } from '../collections/products/constants'

/** Database: one menu (Lunch, Dinner…) / one menu category / one dish */
export type { Category, Menu, Product }

/** Database: one option group on a dish, and one choice in it */
export type OptionGroup = NonNullable<Product['optionGroups']>[number]
export type OptionChoice = NonNullable<OptionGroup['choices']>[number]

/** Allowed values */
export type { CategoryStatus } from '../collections/categories/constants'
export type { OptionType, ProductBadge, ProductStatus } from '../collections/products/constants'

/** Errors and form results */
export type { MenuErrorCode, MenuFormState } from '../validation/errors'

/** Forms: field names (input) and clean data (after Zod) */
export type { CategoryField, CategoryInput } from '../validation/category.schema'
export type { DishField, DishInput } from '../validation/dish.schema'
export type { MenuField, MenuInput } from '../validation/menu.schema'

/* ───────── Screens: what the Menu page shows (derived from the database types) ───────── */

/** A menu (Lunch, Dinner…) with its schedule, as pages and the guest menu use it */
export type MenuSummary = Pick<Menu, 'id' | 'name'> & {
     isDefault: boolean
     schedule: MenuSchedule
}

/** A dining table of this branch, and the menu it always shows (null = the menu on now) */
export type MenuTable = { id: number; label: string; menu: number | null }

/** A category in the side panel, with how many dishes it has and its menus (none = every menu) */
export type MenuCategory = Pick<Category, 'id' | 'name'> & {
     dishes: number
     menus: number[]
     status: CategoryStatus
     /** The Menu page only: the outlets that have it (Available in) */
     outlets?: number[]
}

/** One choice / option group as the page and forms use them (no database ids) */
export type MenuChoice = Pick<OptionChoice, 'name'> & { priceDelta: number }
export type MenuOptionGroup = Pick<OptionGroup, 'name' | 'type'> & {
     required: boolean
     choices: MenuChoice[]
}

/** A dish row in the table — also everything the edit drawer needs */
export type MenuDish = Pick<Product, 'id' | 'name' | 'price' | 'status'> & {
     description: Product['description'] | null
     category: number
     available: boolean
     badge: ProductBadge
     prepMinutes: number | null
     photo: { id: number; url: string } | null
     optionGroups: MenuOptionGroup[]
     /** The Menu page only: each branch's own price (null = menu price) or sold out there */
     branches?: DishBranchPrice[]
     /** The Menu page only: the outlets that sell it (Available in) */
     outlets?: number[]
}

/** A dish at one branch (Prices per branch, decided 2026-12-07) */
export type DishBranchPrice = { outlet: number; price: number | null; soldOut: boolean }

/** Edit dish → Outlets & prices: one outlet's row (sells it there? its price, sold out there) */
export type DishOutletRow = DishBranchPrice & { sell: boolean }

/** A branch of the restaurant (Edit dish → Prices per branch) */
export type MenuBranch = { id: number; name: string }

/** The guest menu: categories in order, each with its dishes on the menu (active; sold out shown) */
export type GuestMenuCategory = Pick<Category, 'id' | 'name'> & { dishes: MenuDish[] }

export type { MenuQuery, MenuTab } from '../menu/query'
export type { MenuNow, MenuSchedule } from '../menu/schedule'
import type { MenuSchedule } from '../menu/schedule'
