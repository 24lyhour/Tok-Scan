/** Ordering data (Payload collections). */
import type { CollectionConfig } from 'payload'

import { Orders } from './orders/collection'
import { TableSessions } from './table-sessions/collection'

export const orderingCollections: CollectionConfig[] = [TableSessions, Orders]

/** Collections the multi-tenant plugin scopes to an organization. */
export const orderingTenantScoped = { 'table-sessions': {}, orders: {} }

export { Orders, TableSessions }
