/** Organization options and limits — plain values, safe to import in client forms. */
/** 'other' = the owner types their own (stored in businessTypeOther) */
export const BUSINESS_TYPES = ['restaurant', 'cafe', 'bar', 'food_court', 'other'] as const
export type BusinessType = (typeof BUSINESS_TYPES)[number]

export const ORG_STATUSES = ['trial', 'pending_approval', 'active', 'suspended', 'closed'] as const
export type OrgStatus = (typeof ORG_STATUSES)[number]

/** Onboarding progress, in order (guide p.23). `done` = finished. */
export const ONBOARDING_STEPS = ['organization', 'outlet', 'tables', 'done'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

/**
 * Brand colours offered in onboarding (guide p.23) — all pass WCAG AA with white text.
 * Stored upper-case in the database; green and ink are tok-scan's own tokens.
 */
export const BRAND_COLORS = {
     green: '#14513F', // = COLORS['brand-700']
     maroon: '#7A2E3A',
     blue: '#1D4ED8',
     orange: '#B4431A',
     ink: '#16181D', // = COLORS.ink
} as const
export type BrandColorId = keyof typeof BRAND_COLORS
export type BrandColor = (typeof BRAND_COLORS)[BrandColorId]
export const BRAND_COLOR_VALUES = Object.values(BRAND_COLORS) as BrandColor[]
export const DEFAULT_BRAND_COLOR: BrandColor = BRAND_COLORS.green

export const ORGANIZATION_LIMITS = {
     name: 80,
     code: 6,
     businessTypeOther: 40,
     /** Short text under the name on the guest menu */
     description: 300,
     /** A social link (URL or @handle) */
     social: 200,
} as const

/** Social links shown in the guest menu footer */
export const SOCIAL_NETWORKS = ['facebook', 'instagram', 'tiktok', 'telegram'] as const
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number]

/** Brand names — the same in every language, so they aren't translated */
export const SOCIAL_NETWORK_NAMES: Record<SocialNetwork, string> = {
     facebook: 'Facebook',
     instagram: 'Instagram',
     tiktok: 'TikTok',
     telegram: 'Telegram',
}

/** A social link is a full http(s) address or an @handle; blank = none. Form and database agree. */
export function isSocialLink(value: string): boolean {
     return value === '' || /^https?:\/\/\S+$/i.test(value) || /^@?[\w.]{2,64}$/.test(value)
}
