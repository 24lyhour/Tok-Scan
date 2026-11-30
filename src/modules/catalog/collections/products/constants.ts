/**
 * Dish options, defaults and limits (Module 8, docs/modules/08-menu.md) — the ONE place these
 * values live: used by the collection, validation/ and the forms. Plain data.
 */
export const PRODUCT_LIMITS = {
     name: 80,
     description: 300,
     /** USD */
     priceMax: 10_000,
     prepMinutesMax: 180,
     optionGroups: 10,
     choicesPerGroup: 20,
     optionName: 40,
     /** USD, per choice */
     priceDeltaMax: 1_000,
     /** Photo upload (guide p.9: JPG/PNG · 1200×900 · max 2 MB) */
     photoBytes: 2 * 1024 * 1024,
} as const

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** active = on the guest menu · draft = hidden from guests */
export const PRODUCT_STATUSES = ['active', 'draft'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]

export const PRODUCT_BADGES = ['none', 'signature', 'bestseller'] as const
export type ProductBadge = (typeof PRODUCT_BADGES)[number]

/** single = pick one (radio, e.g. Portion) · multiple = pick any (checkboxes, e.g. Add-ons) */
export const OPTION_TYPES = ['single', 'multiple'] as const
export type OptionType = (typeof OPTION_TYPES)[number]

/** USD amounts are kept to the cent (decision 2026-11-30: no USD rounding) */
export const toCents = (usd: number) => Math.round(usd * 100) / 100
