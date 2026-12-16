/**
 * Landing page DATA — links, prices, ids and numbers. Shared by every language, never translated.
 * Source: Tok_UIUX_Design_Guide.pdf p.21–22, p.26.
 */

import { PLAN_HIGHLIGHT, PLAN_NAMES, PLAN_PRICES, YEARLY_MONTHS_CHARGED } from '@/modules/core'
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
     // The "Any device" section: install steps, Install button, store apps (added 2026-12-16)
     { id: 'devices', href: '#devices' },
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

/** Why owners choose tok-scan: business results, right after the hero (added 2026-12-16) */
export const benefitIds = ['cash', 'speed', 'numbers', 'money'] as const
/**
 * See tok-scan in action: real screens (the guides' screenshots, `yarn screens:guides`), guest's
 * phone first, then the team's screens, then the owner's numbers
 */
export const showcaseIds = [
     'digitalMenu',
     'restaurantPos',
     'kitchenDisplay',
     'cashDrawer',
     'khqrPayments',
     'salesReports',
] as const satisfies readonly GuideId[]
/** Start with no risk (after Pricing): the owner's last worries before paying */
export const trustIds = ['trial', 'setup', 'data', 'contract'] as const

/** Made for: the kinds of shop tok-scan fits — not only restaurants (added 2026-12-09) */
export const businessIds = ['restaurant', 'cafe', 'bakery', 'bar'] as const

/** Telegram alerts: what tok-scan sends to the restaurant's group (added 2026-12-16) */
export const alertIds = ['receipt', 'refund', 'summary', 'shifts'] as const

/** Any device: the install steps per system (added 2026-12-16) */
export const deviceIds = ['android', 'ios', 'windows', 'mac'] as const
export type DeviceId = (typeof deviceIds)[number]
/** Under the device cards: what the installed app does on its own (public/sw.js) */
export const devicePointIds = ['offline', 'fast', 'updates'] as const

type Env = Record<string, string | undefined>

/**
 * The store pages, once the apps are published (android/README.md, docs/windows-store.md):
 * GOOGLE_PLAY_URL and MICROSOFT_STORE_URL. Unset → no store button. Server only (reads env).
 */
export function storeLinks(env: Env = process.env) {
     const https = (value: string | undefined) => {
          const url = value?.trim()
          return url && url.startsWith('https://') ? url : null
     }
     return {
          googlePlay: https(env.GOOGLE_PLAY_URL),
          microsoftStore: https(env.MICROSOFT_STORE_URL),
     }
}
export type StoreLinks = ReturnType<typeof storeLinks>

/** Before / after: one row per everyday problem tok-scan removes (added 2026-12-16) */
export const beforeAfterIds = ['orders', 'bills', 'cash', 'payments', 'reports'] as const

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
export const plans: Plan[] = (['starter', 'growth', 'premium', 'chain'] as const).map((id) => ({
     id,
     name: PLAN_NAMES[id],
     monthly: PLAN_PRICES[id],
     // Chain: a contract — book a demo instead of signing up
     href: id === 'chain' ? links.demo : links.signup,
     // Growth / Premium stand out the same way in Settings → Plan & billing (core/plans.ts)
     highlight: PLAN_HIGHLIGHT[id],
}))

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
               { id: 'install', href: '#devices' },
               { id: 'alerts', href: '#alerts' },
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
