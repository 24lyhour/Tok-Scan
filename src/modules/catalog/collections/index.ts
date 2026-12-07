/** Menu data (Payload collections) — Module 8. */
import type { CollectionConfig } from 'payload'

import { Categories } from './categories/collection'
import { Menus } from './menus/collection'
import { OutletProductOverrides } from './outlet-product-overrides/collection'
import { Products } from './products/collection'

export const catalogCollections: CollectionConfig[] = [
     Menus,
     Categories,
     Products,
     OutletProductOverrides,
]

/** The multi-tenant plugin scopes each to an organization (overrides are also per branch). */
export const catalogTenantScoped = {
     menus: {},
     categories: {},
     products: {},
     'outlet-product-overrides': {},
}

export { Categories, Menus, OutletProductOverrides, Products }
