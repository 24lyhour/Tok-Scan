import config from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import { loadGuestMenu, loadMenus, menuForTable, restaurantClock } from '@/modules/catalog'
import {
     GuestMenu,
     menuBannerOf,
     menuTemplateOf,
     profileOf,
     todayAtRestaurant,
} from '@/modules/templates'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import type { Organization } from '@/payload-types'
import { interpolate } from '@/shared/i18n/format'
import { defaultLocale, getLocaleConfig, isLocale, type Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import { findTableEntry } from '../server/table-entry'
import { GuestLanguageBar } from './components/guest-language-bar'
import { GuestNotice } from './components/guest-notice'

type Params = Promise<{ org: string; table: string }>
type SearchParams = Promise<Record<string, string | string[] | undefined>>

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

/** The guest's language: ?lang= (the switch), else the restaurant's menu language */
function guestLocale(organization: Organization, lang: string | undefined): Locale {
     if (isLocale(lang)) return lang
     return isLocale(organization.menuLanguage) ? organization.menuLanguage : defaultLocale
}

async function entryOf(params: Params, searchParams: SearchParams) {
     const { org, table } = await params
     const query = await searchParams
     const payload = await getPayload({ config })
     const entry = await findTableEntry(payload, {
          orgSlug: decodeURIComponent(org),
          label: decodeURIComponent(table),
          key: one(query.k),
     })
     return { payload, entry, key: one(query.k), lang: one(query.lang) }
}

export async function guestTableMetadata({
     params,
     searchParams,
}: {
     params: Params
     searchParams: SearchParams
}): Promise<Metadata> {
     const { entry, lang } = await entryOf(params, searchParams)
     // A table's page is private to the people at it (robots.txt also keeps /r/ out)
     const robots = { index: false, follow: false }
     if (entry.kind === 'notFound') return { robots }
     const m = getNamespace(guestLocale(entry.organization, lang), 'ordering')
     return {
          title: {
               absolute: interpolate(m.guest.metaTitle, { restaurant: entry.organization.name }),
          },
          robots,
     }
}

/**
 * /r/{orgSlug}/t/{label}?k={qrKey} — what a guest sees after scanning a table's QR code
 * (Module 1, guide S01–S02): the restaurant's menu for this table — its own menu, or the menus
 * on now — in the restaurant's template and the guest's language. Browse only for now; ordering
 * comes next. An old code or a closed restaurant gets a friendly message, never a bare 404.
 */
export async function GuestTablePage({
     params,
     searchParams,
}: {
     params: Params
     searchParams: SearchParams
}) {
     const { payload, entry, key, lang } = await entryOf(params, searchParams)
     if (entry.kind === 'notFound') notFound()

     const locale = guestLocale(entry.organization, lang)
     const m = getNamespace(locale, 'ordering')
     const common = getNamespace(locale, 'common')
     if (entry.kind !== 'ok') {
          const notice = entry.kind === 'invalid' ? m.guest.invalid : m.guest.unavailable
          return (
               <div lang={getLocaleConfig(locale).htmlLang}>
                    <GuestNotice
                         title={interpolate(notice.title, { restaurant: entry.organization.name })}
                         body={notice.body}
                         restaurant={entry.organization.name}
                         poweredBy={common.poweredBy}
                    />
               </div>
          )
     }

     const { organization, outlet, table } = entry
     const copy = getNamespace(locale, 'templates').guest
     const menus = await loadMenus(payload, organization.id)
     const now = menuForTable(menus, relationId(table.menu) ?? null, restaurantClock())
     const categories = await loadGuestMenu(
          payload,
          organization.id,
          menus.length > 0 ? now.current.map((x) => x.id) : null,
     )
     const hrefFor = (to: Locale) => {
          const search = new URLSearchParams({ ...(key ? { k: key } : {}), lang: to })
          return `?${search.toString()}`
     }

     return (
          <div lang={getLocaleConfig(locale).htmlLang}>
               <GuestLanguageBar current={locale} hrefFor={hrefFor} label={m.guest.language} />
               <GuestMenu
                    template={menuTemplateOf(organization.menuTemplate)}
                    profile={profileOf(organization, outlet)}
                    today={todayAtRestaurant()}
                    table={interpolate(m.guest.table, { label: table.label })}
                    categories={categories}
                    locale={locale}
                    copy={copy}
                    menu={menuBannerOf({
                         shown: now.current,
                         next: now.next,
                         menuCount: menus.length,
                         locale,
                         copy,
                    })}
                    khrRate={
                         organization.menuShowKhr === false
                              ? null
                              : (outlet.currency?.exchangeRate ?? OUTLET_DEFAULTS.exchangeRate)
                    }
               />
          </div>
     )
}
