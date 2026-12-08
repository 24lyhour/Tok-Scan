import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getNamespace } from '@/i18n/messages'
import { TranslationsProvider } from '@/i18n/provider'
import {
     GuestMenu,
     menuBannerOf,
     menuTemplateOf,
     profileOf,
     todayAtRestaurant,
} from '@/modules/templates'
import { abaIsOn, guestChoices, guestPaymentsOf } from '@/modules/payment-methods'
import { OUTLET_DEFAULTS } from '@/modules/tenancy/rules'
import { interpolate } from '@/shared/i18n/format'
import { getLocaleConfig } from '@/shared/i18n/locales'

import { guestsPayFirst } from '../logic/kitchen'
import { taxSettingsOf } from '../logic/totals'
import { loadTableMenu } from '../server/table-menu'
import { loadTableOrders } from '../server/table-orders'
import { AddToCart } from './components/add-to-cart'
import { CartBar } from './components/cart-bar'
import { CartProvider } from './components/cart'
import { GuestLanguageBar } from './components/guest-language-bar'
import { GuestEntryNotice } from './components/guest-notice'
import { GuestOrdersLink } from './components/guest-orders-link'
import { guestEntry, guestMetadata, type GuestParams, type GuestSearchParams } from './entry'

export async function guestTableMetadata({
     params,
     searchParams,
}: {
     params: GuestParams
     searchParams: GuestSearchParams
}): Promise<Metadata> {
     return guestMetadata(params, searchParams)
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
     params: GuestParams
     searchParams: GuestSearchParams
}) {
     const {
          payload,
          entry,
          key,
          org,
          label,
          locale,
          preview,
          realHref,
          ordersHref,
          billHref,
          languageHref,
     } = await guestEntry(params, searchParams)
     if (entry.kind === 'notFound') notFound()

     const m = getNamespace(locale, 'ordering')
     if (entry.kind !== 'ok') {
          return (
               <GuestEntryNotice
                    kind={entry.kind}
                    organization={entry.organization}
                    locale={locale}
               />
          )
     }

     const { organization, outlet, table } = entry
     const copy = getNamespace(locale, 'templates').guest
     const [{ menus, now, categories }, { orders }] = await Promise.all([
          loadTableMenu(payload, organization.id, table),
          loadTableOrders(payload, {
               organizationId: organization.id,
               outletId: outlet.id,
               tableId: table.id,
          }),
     ])
     const tableName = interpolate(m.guest.table, { label: table.label })
     // Pay first (Settings → Kitchen & service): the cart's checkout offers what the owner allows
     const payFirst = guestsPayFirst(outlet)
     const payChoices = payFirst
          ? guestChoices(guestPaymentsOf(organization), await abaIsOn(payload, organization.id))
          : []

     return (
          <TranslationsProvider namespaces={['ordering', 'common', 'billing']} locale={locale}>
               {/* A preview's cart never mixes with a real guest's on the same phone */}
               <CartProvider
                    storageKey={`tok-cart${preview ? '-preview' : ''}:${org}:${label}:${key}`}
               >
                    <div lang={getLocaleConfig(locale).htmlLang} className="pb-24">
                         {preview && (
                              <p
                                   role="status"
                                   className="sticky top-0 z-50 bg-ink px-4 py-2 text-center text-xs font-semibold text-white"
                              >
                                   {m.guest.previewBanner}{' '}
                                   <a href={realHref} className="underline underline-offset-2">
                                        {m.guest.previewReal}
                                   </a>
                              </p>
                         )}
                         <GuestLanguageBar
                              current={locale}
                              hrefFor={languageHref}
                              label={m.guest.language}
                         >
                              {orders.length > 0 && (
                                   <GuestOrdersLink
                                        href={ordersHref}
                                        label={m.guest.myOrders}
                                        count={orders.length}
                                   />
                              )}
                         </GuestLanguageBar>
                         <GuestMenu
                              template={menuTemplateOf(organization.menuTemplate)}
                              profile={profileOf(organization, outlet)}
                              today={todayAtRestaurant()}
                              table={tableName}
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
                                        : (outlet.currency?.exchangeRate ??
                                          OUTLET_DEFAULTS.exchangeRate)
                              }
                              renderAdd={(dish) => <AddToCart dish={dish} />}
                         />
                         <CartBar
                              table={{ org, label, key, name: tableName }}
                              taxes={taxSettingsOf(outlet.taxes)}
                              ordersHref={`${ordersHref}&placed={number}`}
                              billHref={billHref}
                              payFirst={payFirst}
                              payChoices={payChoices}
                              preview={preview}
                         />
                    </div>
               </CartProvider>
          </TranslationsProvider>
     )
}
