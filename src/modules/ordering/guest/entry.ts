import 'server-only'

import config from '@payload-config'
import type { Metadata } from 'next'
import { getPayload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import type { Organization } from '@/payload-types'
import { interpolate } from '@/shared/i18n/format'
import { defaultLocale, isLocale, type Locale } from '@/shared/i18n/locales'

import { findTableEntry } from '../server/table-entry'

export type GuestParams = Promise<{ org: string; table: string }>
export type GuestSearchParams = Promise<Record<string, string | string[] | undefined>>

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

/** The guest's language: ?lang= (the switch), else the restaurant's menu language */
export function guestLocale(organization: Organization, lang: string | undefined): Locale {
     if (isLocale(lang)) return lang
     return isLocale(organization.menuLanguage) ? organization.menuLanguage : defaultLocale
}

/**
 * Everything a guest table page needs from its URL (/r/{org}/t/{label}?k=&lang=&placed=): the
 * table entry (restaurant, branch, table — or why not), the guest's language, and the links
 * between the menu and the orders page.
 */
export async function guestEntry(params: GuestParams, searchParams: GuestSearchParams) {
     const route = await params
     const query = await searchParams
     const org = decodeURIComponent(route.org)
     const label = decodeURIComponent(route.table)
     const key = one(query.k)
     // The owner's "Preview as guest" (decided 2026-12-07): the real page, ordering switched off
     const preview = one(query.preview) === '1'
     const payload = await getPayload({ config })
     const entry = await findTableEntry(payload, { orgSlug: org, label, key })
     const locale =
          entry.kind === 'notFound'
               ? defaultLocale
               : guestLocale(entry.organization, one(query.lang))
     const base = `/r/${encodeURIComponent(org)}/t/${encodeURIComponent(label)}`
     const keep: Record<string, string> = preview ? { preview: '1' } : {}
     const search = (extra: Record<string, string> = {}) =>
          `?${new URLSearchParams({ k: key ?? '', lang: locale, ...keep, ...extra })}`
     return {
          payload,
          entry,
          org,
          label,
          key: key ?? '',
          locale,
          preview,
          placed: one(query.placed),
          menuHref: `${base}${search()}`,
          /** The same page with ordering on (the preview banner's "Order for real") */
          realHref: `${base}?${new URLSearchParams({ k: key ?? '', lang: locale })}`,
          ordersHref: `${base}/orders${search()}`,
          /** The table's bill (Module 3) */
          billHref: `${base}/bill${search()}`,
          /** This page in another language */
          languageHref: (to: Locale) =>
               `?${new URLSearchParams({ k: key ?? '', lang: to, ...keep })}`,
     }
}

/** Title (the restaurant's name) and noindex — a table's pages are private to the people at it */
export async function guestMetadata(
     params: GuestParams,
     searchParams: GuestSearchParams,
): Promise<Metadata> {
     const { entry, locale } = await guestEntry(params, searchParams)
     const robots = { index: false, follow: false }
     if (entry.kind === 'notFound') return { robots }
     const m = getNamespace(locale, 'ordering')
     return {
          title: {
               absolute: interpolate(m.guest.metaTitle, { restaurant: entry.organization.name }),
          },
          robots,
     }
}
