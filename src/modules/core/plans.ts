/**
 * Plan limits (design guide p.26) — the ONE place these numbers live. Used by the pricing page
 * and to enforce limits (tables in onboarding now; outlets and staff when those screens exist).
 * Prices are still in marketing/landing/content/data.ts; both move to Module 15 (Subscription).
 */
export const PLAN_IDS = ['starter', 'growth', 'premium', 'chain'] as const
export type PlanId = (typeof PLAN_IDS)[number]

/** Product names — the same in every language */
export const PLAN_NAMES: Record<PlanId, string> = {
     starter: 'Starter',
     growth: 'Growth',
     premium: 'Premium',
     chain: 'Chain',
}

export type PlanLimits = { outlets: number; tables: number; staff: number }

export const PLAN_LIMITS: Record<PlanId, PlanLimits | null> = {
     starter: { outlets: 1, tables: 15, staff: 5 },
     growth: { outlets: 3, tables: 60, staff: 25 },
     premium: { outlets: 5, tables: 150, staff: 50 },
     /** Custom contract — no fixed limits */
     chain: null,
}

/**
 * Monthly price in US dollars (design guide p.26 sample prices — confirm before launch). The ONE
 * place prices live: the landing page and Settings → Plan & billing read them. null = Chain, a
 * custom contract (talk to sales).
 */
export const PLAN_PRICES: Record<PlanId, number | null> = {
     starter: 19,
     growth: 49,
     premium: 89,
     chain: null,
}

/**
 * How a plan stands out wherever plans are listed (landing page, Settings → Plan & billing):
 * Growth = "Most popular" (brand green), Premium = gold. One place, so both lists look the same.
 */
export const PLAN_HIGHLIGHT: Partial<Record<PlanId, 'primary' | 'premium'>> = {
     growth: 'primary',
     premium: 'premium',
}

/** Yearly = 10 months charged (2 months free) */
export const YEARLY_MONTHS_CHARGED = 10

/** How a paid plan is billed */
export const PLAN_PERIODS = ['month', 'year'] as const
export type PlanPeriod = (typeof PLAN_PERIODS)[number]

/**
 * The 14-day free trial: enough to try QR ordering in one outlet (decided 2026-11-26 — replaces
 * "trial = Growth"). Upgrading lifts these limits.
 */
export const TRIAL_LIMITS: PlanLimits = { outlets: 1, tables: 5, staff: 3 }

/** The plan an organization is on: a paid plan, or the free trial */
export const PLAN_TIERS = ['trial', ...PLAN_IDS] as const
export type PlanTier = (typeof PLAN_TIERS)[number]

const isPlanTier = (value: unknown): value is PlanTier => PLAN_TIERS.some((t) => t === value)

/**
 * The organization's plan (`organizations.plan`, set by tok-scan staff in the console until
 * billing exists — Module 15). Missing or unknown = the free trial.
 */
export function planOf(organization?: { plan?: string | null }): PlanTier {
     return isPlanTier(organization?.plan) ? organization.plan : 'trial'
}

/**
 * After a PAID period ends: this many days of grace (a warning on every app page), then tok-scan
 * locks the restaurant until it pays. The free trial has no grace: locked the moment it ends (it
 * was warned in its last week). Decided 2026-12-14. Locked = every app page but Plan & billing,
 * and guests' QR ordering. Nothing is deleted; paying unlocks it at once.
 */
export const PLAN_GRACE_DAYS = 2

/** The plan ran out: still in its grace days, or locked (with when it ended and locks) */
export type PlanLock = { kind: 'grace' | 'locked'; endedAt: Date; locksAt: Date }

/**
 * How the restaurant stands after its trial / paid period: null while it runs. Chain (a contract
 * with the tok-scan team) and a trial without an end date are never locked by themselves. On the
 * server, use core/payload → planLockNow (a next period already paid counts).
 */
export function planLockOf(
     organization: {
          plan?: string | null
          paidUntil?: string | null
          trialEndsAt?: string | null
     },
     now = new Date(),
): PlanLock | null {
     const plan = planOf(organization)
     if (plan === 'chain') return null
     const end = plan === 'trial' ? organization.trialEndsAt : organization.paidUntil
     if (!end) return null
     const endedAt = new Date(end)
     if (endedAt.getTime() > now.getTime()) return null
     const grace = plan === 'trial' ? 0 : PLAN_GRACE_DAYS
     const locksAt = new Date(endedAt.getTime() + grace * 24 * 60 * 60 * 1000)
     return { kind: now.getTime() >= locksAt.getTime() ? 'locked' : 'grace', endedAt, locksAt }
}

/**
 * Guest menu templates (decided 2026-11-30): the free trial and Starter get the one free template;
 * Growth and up get all of them.
 */
export const MENU_TEMPLATE_ACCESS: Record<PlanTier, 'free' | 'all'> = {
     trial: 'free',
     starter: 'free',
     growth: 'all',
     premium: 'all',
     chain: 'all',
}

/**
 * Menus a restaurant can have, e.g. Breakfast / Lunch / Dinner (decided 2026-11-30): free trial and
 * Starter 3, Growth and up unlimited (null).
 */
export const MENU_LIMITS: Record<PlanTier, number | null> = {
     trial: 3,
     starter: 3,
     growth: null,
     premium: null,
     chain: null,
}

/** How many menus this organization may have (null = no limit) */
export function menuLimitFor(organization?: { plan?: string | null }): number | null {
     return MENU_LIMITS[planOf(organization)]
}

/** Limits a plan-limited resource can be checked against */
export type LimitedResource = keyof PlanLimits

/** Limits for an organization's plan, or null for no fixed limit (Chain: custom contract). */
export function limitsFor(organization?: { plan?: string | null }): PlanLimits | null {
     const plan = planOf(organization)
     return plan === 'trial' ? TRIAL_LIMITS : PLAN_LIMITS[plan]
}

/**
 * The limits that apply while a plan is booked for the next period: for each resource the
 * smaller of the two (null = no fixed limit). A restaurant on Growth that booked Starter can't
 * add a second outlet — it would no longer fit Starter on the day it starts.
 */
export function stricterLimits(
     current: PlanLimits | null,
     next: PlanLimits | null,
): PlanLimits | null {
     if (!current) return next
     if (!next) return current
     return {
          outlets: Math.min(current.outlets, next.outlets),
          tables: Math.min(current.tables, next.tables),
          staff: Math.min(current.staff, next.staff),
     }
}

/** Does `next` allow less than `current` of any resource? */
export const isSmaller = (current: PlanLimits | null, next: PlanLimits | null) =>
     next !== null &&
     (current === null ||
          next.outlets < current.outlets ||
          next.tables < current.tables ||
          next.staff < current.staff)
