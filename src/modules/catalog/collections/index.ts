/** Menu data (Payload collections) — Module 8. */
import type { CollectionConfig } from 'payload'

import { Categories } from './categories/collection'
import { Products } from './products/collection'

export const catalogCollections: CollectionConfig[] = [Categories, Products]

/** Organization-wide menu: the multi-tenant plugin scopes both to an organization. */
export const catalogTenantScoped = { categories: {}, products: {} }

export { Categories, Products }
