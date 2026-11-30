/** Menu category limits (Module 8) — used by the collection, validation and forms. Plain data. */
export const CATEGORY_LIMITS = { name: 60 } as const

/** active = on the guest menu · hidden = guests don't see the category or its products */
export const CATEGORY_STATUSES = ['active', 'hidden'] as const
export type CategoryStatus = (typeof CATEGORY_STATUSES)[number]
