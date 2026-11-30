import { ArrowLeft, Eye } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import type { TemplatesContent } from '@/i18n/messages'
import { getNamespace } from '@/i18n/messages'
import { getTranslations } from '@/i18n/server'
import {
     type GuestMenuCategory,
     loadGuestMenu,
     loadMenus,
     menuNow,
     restaurantClock,
} from '@/modules/catalog'
import { getOrgContext } from '@/modules/tenancy'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { interpolate } from '@/shared/i18n/format'
import { defaultLocale, isLocale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'

import { GuestMenu } from '../menu-templates/components/guest-menu'
import { isMenuTemplateId, menuTemplateOf } from '../menu-templates/registry'
import { profileOf, todayAtRestaurant } from '../server/profile'

type SearchParams = Promise<{ template?: string | string[]; menu?: string | string[] }>

export async function menuPreviewMetadata({
     searchParams,
}: {
     searchParams: SearchParams
}): Promise<Metadata> {
     const { m } = await getTranslations('templates')
     const { template } = await searchParams
     const name = isMenuTemplateId(template) ? m.items[template].name : m.title
     return { title: interpolate(m.guest.previewBar, { name }), robots: { index: false } }
}

/** Sample dishes (from the texts) for a restaurant that hasn't added any yet */
function sampleMenu(sample: TemplatesContent['sample']): GuestMenuCategory[] {
     return [
          {
               id: 0,
               name: { en: sample.categories[0] ?? '' },
               dishes: sample.dishes.map((d, i) => ({
                    id: i + 1,
                    name: { en: d.name },
                    description: { en: d.note },
                    price: Number(d.price.replace(/[^0-9.]/g, '')),
                    status: 'active' as const,
                    category: 0,
                    available: true,
                    badge: i === 0 ? ('signature' as const) : ('none' as const),
                    prepMinutes: null,
                    photo: null,
                    optionGroups: [],
               })),
          },
     ]
}

/**
 * /menu/design/preview?template=<template> — full page, in a new tab: the owner's own menu as guests
 * will see it in that template (locked templates too, so they can decide before upgrading). No
 * template, or an unknown one: the restaurant's current design. Owner session only — the restaurant
 * always comes from the session, never from the URL.
 */
export async function MenuPreviewPage({ searchParams }: { searchParams: SearchParams }) {
     const { template: requested, menu: menuParam } = await searchParams
     const { payload, organization, outlet } = await getOrgContext()
     const { m } = await getTranslations('templates')
     // The menu itself in the restaurant's default language (Settings → Guest menu), like guests
     // see it; only the preview bar stays in the owner's language
     const locale = isLocale(organization.menuLanguage) ? organization.menuLanguage : defaultLocale
     const menuText = getNamespace(locale, 'templates')
     const template = menuTemplateOf(
          isMenuTemplateId(requested) ? requested : organization.menuTemplate,
     )

     // Every menu on now (or ?menu=<id> to preview one); off-hours: the default + the next one
     const menus = await loadMenus(payload, organization.id)
     const chosen = menus.find((x) => String(x.id) === String(menuParam))
     const now = menuNow(menus, restaurantClock())
     const shown = chosen ? [chosen] : now.current
     const menu = await loadGuestMenu(
          payload,
          organization.id,
          menus.length > 0 ? shown.map((x) => x.id) : null,
     )
     const next = !chosen && now.next ? now.next : null
     const only = shown.length === 1 ? shown[0] : undefined

     return (
          <>
               <div className="sticky top-0 z-50 flex items-center gap-3 bg-ink px-4 py-2 text-xs text-white">
                    <Eye aria-hidden className="size-4 shrink-0 text-saffron-300" />
                    <p className="min-w-0 flex-1">
                         <span className="font-semibold">
                              {interpolate(m.guest.previewBar, { name: m.items[template.id].name })}
                         </span>
                         <span className="hidden text-white/60 sm:inline">
                              {' '}
                              · {m.guest.previewHint}
                         </span>
                    </p>
                    <Link
                         href={APP_ROUTES.menuDesign}
                         className="inline-flex shrink-0 items-center gap-1 font-semibold text-white hover:underline"
                    >
                         <ArrowLeft aria-hidden className="size-3.5" />
                         {m.guest.previewBack}
                    </Link>
               </div>
               <GuestMenu
                    template={template}
                    profile={profileOf(organization, outlet)}
                    today={todayAtRestaurant()}
                    table={menuText.sample.table}
                    categories={menu.length > 0 ? menu : sampleMenu(menuText.sample)}
                    locale={locale}
                    copy={menuText.guest}
                    menu={
                         shown.length > 0 && menus.length > 1
                              ? {
                                     // "Lunch · 11:00–14:30", or "Lunch · Drinks" when several are on
                                     name: shown.map((x) => pickText(x.name, locale)).join(' · '),
                                     hours:
                                          only?.schedule.type === 'timed'
                                               ? `${only.schedule.opens}–${only.schedule.closes}`
                                               : null,
                                     next: next
                                          ? interpolate(menuText.guest.nextMenu, {
                                                 name: pickText(next.menu.name, locale),
                                                 time: next.opens,
                                            })
                                          : null,
                                }
                              : null
                    }
                    khrRate={
                         organization.menuShowKhr === false
                              ? null
                              : (outlet.currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate)
                    }
               />
          </>
     )
}
