/** Inventory limits and values — used by the collection, validation and forms. Plain data. */
export const INVENTORY_LIMITS = { name: 80 } as const

/** active = in use · archived = kept for history, hidden from lists */
export const INVENTORY_STATUSES = ['active', 'archived'] as const
export type InventoryStatus = (typeof INVENTORY_STATUSES)[number]
