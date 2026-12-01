/**
 * The guest menu's "which menu" bar: "Lunch · 11:00–14:30", "Lunch · Drinks" when several are on,
 * and off-hours "Dinner from 17:00". Shared by the guest QR page and the owner's preview, so both
 * say the same thing. Pure: no database, no React.
 */
import type { MenuSummary } from '@/modules/catalog'
import type { TemplatesContent } from '@/i18n/messages'
import { interpolate } from '@/shared/i18n/format'
import type { Locale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'

export type MenuBanner = { name: string; hours: string | null; next: string | null }

export function menuBannerOf({
     shown,
     next,
     menuCount,
     locale,
     copy,
}: {
     /** The menus guests see now */
     shown: readonly MenuSummary[]
     /** Off-hours: the next menu and when it opens */
     next: { menu: MenuSummary; opens: string } | null
     /** How many menus the restaurant has (one menu: no bar needed) */
     menuCount: number
     locale: Locale
     copy: TemplatesContent['guest']
}): MenuBanner | null {
     if (shown.length === 0 || menuCount <= 1) return null
     const only = shown.length === 1 ? shown[0] : undefined
     return {
          name: shown.map((m) => pickText(m.name, locale)).join(' · '),
          hours:
               only?.schedule.type === 'timed'
                    ? `${only.schedule.opens}–${only.schedule.closes}`
                    : null,
          next: next
               ? interpolate(copy.nextMenu, {
                      name: pickText(next.menu.name, locale),
                      time: next.opens,
                 })
               : null,
     }
}
