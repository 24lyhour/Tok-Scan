/**
 * Guide pages DATA — one public page per topic people search for (Google), in English, Khmer and
 * Chinese. The words are in `src/i18n/<lang>/guides.ts`. Add a guide: a path here, its text
 * there, and a route in src/app/(frontend) (+ /km, /zh).
 */
import { localizedPath, locales, type Locale } from '@/shared/i18n/locales'

export const GUIDE_IDS = [
     'digitalMenu',
     'restaurantPos',
     'cashDrawer',
     'kitchenDisplay',
     'staffShifts',
     'khqrPayments',
     'salesReports',
     'multiOutlet',
     'splitPayments',
] as const
export type GuideId = (typeof GUIDE_IDS)[number]

export const GUIDES: Record<GuideId, string> = {
     /** "digital menu", "menu digital", "online menu", "food menu" … Cambodia */
     digitalMenu: '/digital-menu-cambodia',
     /** "restaurant POS", "POS system", "cloud POS" … Cambodia */
     restaurantPos: '/restaurant-pos-cambodia',
     /** "cash drawer", "cash register", "cash up" … in dollars and riel */
     cashDrawer: '/cash-drawer-cambodia',
     /** "kitchen display system", "KDS" … restaurants in Cambodia */
     kitchenDisplay: '/kitchen-display-cambodia',
     /** "restaurant staff management", "staff shifts", "PIN sign-in" … */
     staffShifts: '/restaurant-staff-management-cambodia',
     /** "KHQR payment", "ABA PayWay", "QR payment" … restaurants in Cambodia */
     khqrPayments: '/khqr-payment-cambodia',
     /** "restaurant sales report", "POS report", "Excel" … */
     salesReports: '/restaurant-sales-reports-cambodia',
     /** "multi-outlet", "restaurant chain software", "multiple branches" … */
     multiOutlet: '/multi-outlet-restaurant-cambodia',
     /** "split bill", "restaurant cashier", "split payment" … */
     splitPayments: '/split-bill-cashier-cambodia',
}

/** When the guides' text last changed (sitemap <lastmod>) — update it with the text */
export const GUIDES_UPDATED = '2026-12-09'

/** A guide's URL in a language */
export const guidePath = (id: GuideId, locale: Locale) => localizedPath(GUIDES[id], locale)

/** A guide in every language, for hreflang (x-default = English) */
export function guideLanguages(id: GuideId): Record<string, string> {
     return {
          ...Object.fromEntries(locales.map((l) => [l.code, guidePath(id, l.code)])),
          'x-default': guidePath(id, 'en'),
     }
}
