/** inventory data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { Inventories } from './inventories/collection'

export const inventoryCollections: CollectionConfig[] = [Inventories]

/** Organization-wide: the multi-tenant plugin adds `tenant` and scopes every read and write. */
export const inventoryTenantScoped = { inventories: {} }

export { Inventories }
