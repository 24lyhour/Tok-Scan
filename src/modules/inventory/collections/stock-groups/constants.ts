/**
 * Stock groups (Module 17 spec §3.1): how a restaurant sorts its stock items — its own list
 * (decided 2026-12-11: no fixed groups; every kitchen sorts differently). Plain data.
 */
export const STOCK_GROUP_LIMITS = { name: 40, perOrganization: 50 } as const

/** The starter groups a new restaurant may add in one tap — their names live in the i18n files */
export const USUAL_STOCK_GROUPS = [
     'meatFish',
     'vegetables',
     'dryGoods',
     'dairy',
     'drinks',
     'packaging',
     'other',
] as const
export type UsualStockGroup = (typeof USUAL_STOCK_GROUPS)[number]
