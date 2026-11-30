/** Menu data (Payload collections) — Module 8. */
import type { CollectionConfig } from 'payload'

import { Categories } from './categories/collection'
import { Menus } from './menus/collection'
import { Products } from './products/collection'

export const catalogCollections: CollectionConfig[] = [Menus, Categories, Products]

/** Organization-wide menu: the multi-tenant plugin scopes each to an organization. */
export const catalogTenantScoped = { menus: {}, categories: {}, products: {} }

export { Categories, Menus, Products }
