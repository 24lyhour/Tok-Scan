/**
 * Landing page DATA — links, prices, ids and numbers. Shared by every language, never translated.
 * Source: Tok_UIUX_Design_Guide.pdf p.21–22, p.26.
 */

import { PLAN_NAMES, PLAN_PRICES, YEARLY_MONTHS_CHARGED } from '@/modules/core'
import { localizedPath, type Locale } from '@/shared/i18n/locales'

import { ABOUT_PATH } from '../about/data'
import { GUIDES, type GuideId } from '../guides/data'
import { SUPPORT } from '@/shared/config/contact'
import { formatMoney, interpolate } from '@/shared/i18n/format'

/** The legal pages (footer, sitemap) */
export const LEGAL_PATHS = { privacy: '/privacy', terms: '/terms' } as const

export const links = {
     /** Every primary CTA leads into onboarding step 1 (guide p.21 "One goal per page") */
     signup: '/signup',
     login: '/login',
     // Guide p.21–22: demos and sales go through Telegram
     demo: SUPPORT.telegram,
     telegram: SUPPORT.telegram,
     telegramHandle: SUPPORT.telegramHandle,
} as const

export const navItems = [
     { id: 'features', href: '#features' },
     { id: 'how', href: '#how-it-works' },
     { id: 'pricing', href: '#pricing' },
     { id: 'chains', href: '#chains' },
     { id: 'faq', href: '#faq' },
] as const

/**
 * A link to a home-page section (`#pricing`): in-page on the home page, and through the home page
 * in the reader's language elsewhere (`/km#pricing` on the Privacy page). Other links pass through.
 */
export const sectionHref = (href: string, home?: string) =>
     home && href.startsWith('#') ? `${home}${href}` : href

/** A footer link's URL for the reader: section links as above, guides in the reader's language */
export const footerHref = (href: string, home: string | undefined, locale: Locale) =>
     href === ABOUT_PATH || Object.values(GUIDES).some((path) => path === href)
          ? localizedPath(href, locale)
          : sectionHref(href, home)

/** Made for: the kinds of shop tok-scan fits — not only restaurants (added 2026-12-09) */
export const businessIds = ['restaurant', 'cafe', 'bakery', 'bar'] as const

/** How it works: a whole working day, from the first order to the day's report (updated 2026-12-05) */
export const stepIds = ['scan', 'counter', 'cook', 'pay', 'close', 'report'] as const
/** Nine cards, three rows: ordering, then the till and the team, then the group (updated 2026-12-05) */
export const featureIds = [
     'menu',
     'pos',
     'kitchen',
     'split',
     'khqr',
     'drawer',
     'staff',
     'outlets',
     'reports',
] as const

/** Feature cards with a guide page of their own ("Learn more" → /restaurant-pos-cambodia …) */
export const featureGuides: Partial<Record<(typeof featureIds)[number], GuideId>> = {
     menu: 'digitalMenu',
     pos: 'restaurantPos',
     kitchen: 'kitchenDisplay',
     drawer: 'cashDrawer',
     staff: 'staffShifts',
     khqr: 'khqrPayments',
     reports: 'salesReports',
     outlets: 'multiOutlet',
     split: 'splitPayments',
}

export type BillingCycle = 'monthly' | 'yearly'
export type PlanId = 'starter' | 'growth' | 'premium' | 'chain'

export type Plan = {
     id: PlanId
     name: string
     /** USD per month, billed monthly. null = custom pricing */
     monthly: number | null
     href: string
     highlight?: 'primary' | 'premium'
}

/** Yearly = 2 months free, shown as the per-month equivalent (core/plans.ts) */
export const yearlyMonthsCharged = YEARLY_MONTHS_CHARGED

// Prices: core/plans.ts (PLAN_PRICES), shared with Settings → Plan & billing
export const plans: Plan[] = [
     { id: 'starter', name: PLAN_NAMES.starter, monthly: PLAN_PRICES.starter, href: links.signup },
     {
          id: 'growth',
          name: PLAN_NAMES.growth,
          monthly: PLAN_PRICES.growth,
          href: links.signup,
          highlight: 'primary',
     },
     {
          id: 'premium',
          name: PLAN_NAMES.premium,
          monthly: PLAN_PRICES.premium,
          href: links.signup,
          highlight: 'premium',
     },
     { id: 'chain', name: PLAN_NAMES.chain, monthly: PLAN_PRICES.chain, href: links.demo },
]

/** Cheapest monthly plan ("Plans start at $19") */
export const startingPrice = Math.min(
     ...plans.flatMap((p) => (p.monthly === null ? [] : [p.monthly])),
)

/** An FAQ answer with its `{price}` filled in (the price is data, not copy) */
export const faqAnswer = (answer: string) =>
     interpolate(answer, { price: formatMoney(startingPrice) })

export const footerColumns = [
     {
          id: 'product',
          links: [
               { id: 'features', href: '#features' },
               { id: 'pricing', href: '#pricing' },
               { id: 'chains', href: '#chains' },
               { id: 'digitalMenu', href: GUIDES.digitalMenu },
               { id: 'restaurantPos', href: GUIDES.restaurantPos },
               { id: 'cashDrawer', href: GUIDES.cashDrawer },
          ],
     },
     {
          id: 'company',
          links: [
               { id: 'about', href: ABOUT_PATH },
               { id: 'contact', href: '#contact' },
               { id: 'telegram', href: links.telegram },
          ],
     },
     {
          id: 'legal',
          links: [
               { id: 'terms', href: LEGAL_PATHS.terms },
               { id: 'privacy', href: LEGAL_PATHS.privacy },
          ],
     },
] as const
