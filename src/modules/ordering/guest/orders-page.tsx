import { Check, ChevronLeft, CircleCheck, Plus, ReceiptText } from 'lucide-react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getNamespace } from '@/i18n/messages'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { getLocaleConfig } from '@/shared/i18n/locales'
import { isTranslatedText, pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import type { OrderStatus } from '../collections/orders/constants'
import { shortOrderNumber } from '../logic/numbers'
import { loadTableOrders } from '../server/table-orders'
import { GuestLanguageBar } from './components/guest-language-bar'
import { GuestEntryNotice } from './components/guest-notice'
import { LiveRefresh } from '@/shared/components/live-refresh'
import { guestEntry, guestMetadata, type GuestParams, type GuestSearchParams } from './entry'

/** The steps a guest sees (guide S06) — cancelled shows on its own */
const STEPS: OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready', 'served']

export async function guestOrdersMetadata({
     params,
     searchParams,
}: {
     params: GuestParams
     searchParams: GuestSearchParams
}): Promise<Metadata> {
     return guestMetadata(params, searchParams)
}

/**
 * /r/{org}/t/{label}/orders?k= — the guest's orders at this table (guide S05 + S06): "Order placed!"
 * right after sending, then every order of this visit with its live step and dishes. Updates by
 * itself every 10 seconds. "Order more" goes back to the menu (the cart is kept).
 */
export async function GuestOrdersPage({
     params,
     searchParams,
}: {
     params: GuestParams
     searchParams: GuestSearchParams
}) {
     const { payload, entry, locale, placed, menuHref, billHref, languageHref } = await guestEntry(
          params,
          searchParams,
     )
     if (entry.kind === 'notFound') notFound()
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
     const m = getNamespace(locale, 'ordering').guest
     const { orders } = await loadTableOrders(payload, {
          organizationId: organization.id,
          outletId: outlet.id,
          tableId: table.id,
     })
     const justPlaced = placed ? orders.find((o) => o.number === placed) : undefined

     return (
          <div lang={getLocaleConfig(locale).htmlLang} className="min-h-dvh bg-paper pb-28">
               <LiveRefresh />
               <GuestLanguageBar current={locale} hrefFor={languageHref} label={m.language}>
                    <a
                         href={menuHref}
                         className="mr-auto inline-flex h-8 items-center gap-1 rounded-full px-2 text-xs font-semibold text-ink hover:bg-paper"
                    >
                         <ChevronLeft aria-hidden className="size-4" />
                         {organization.name}
                    </a>
               </GuestLanguageBar>

               <main className="mx-auto max-w-md space-y-4 px-4 pt-4">
                    {justPlaced && (
                         <section
                              aria-labelledby="placed-title"
                              className="rounded-3xl border border-success/30 bg-white p-5 text-center"
                         >
                              <CircleCheck aria-hidden className="mx-auto size-10 text-success" />
                              <h1 id="placed-title" className="mt-2 text-xl font-bold text-ink">
                                   {m.placedTitle}
                              </h1>
                              <p className="mt-1 text-sm text-ink-2">{m.placedBody}</p>
                              <p className="tabular mt-3 text-sm font-semibold text-ink">
                                   {justPlaced.number}
                              </p>
                         </section>
                    )}

                    <div className="flex items-center justify-between">
                         <h2 className="text-lg font-bold text-ink">
                              {interpolate(m.ordersTitle, {
                                   table: interpolate(m.table, { label: table.label }),
                              })}
                         </h2>
                         <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-brand-700">
                              <span
                                   aria-hidden
                                   className="size-1.5 rounded-full bg-success motion-safe:animate-pulse"
                              />
                              {m.live}
                         </span>
                    </div>

                    {orders.length === 0 && <p className="text-sm text-ink-2">{m.noOrders}</p>}

                    {orders.map((order) => {
                         const step = STEPS.indexOf(order.status)
                         const cancelled = order.status === 'cancelled'
                         // Pay-first branch: not in the kitchen until it is paid
                         const toPay = order.payFirst === true && !order.paidAt && !cancelled
                         return (
                              <article
                                   key={order.id}
                                   aria-label={order.number}
                                   className="rounded-3xl border border-line bg-white p-5"
                              >
                                   <div className="flex items-center justify-between gap-3">
                                        <p className="tabular font-bold text-ink">
                                             {shortOrderNumber(order.number)}
                                        </p>
                                        <p
                                             className={cn(
                                                  'text-sm font-semibold',
                                                  cancelled
                                                       ? 'text-error'
                                                       : toPay
                                                         ? 'text-saffron-600'
                                                         : 'text-brand-700',
                                             )}
                                        >
                                             {toPay ? m.waitingPayment : m.status[order.status]}
                                        </p>
                                   </div>
                                   {toPay && (
                                        <a
                                             href={billHref}
                                             className="mt-3 flex h-11 items-center justify-center rounded-2xl bg-saffron-500 text-sm font-semibold text-ink hover:bg-saffron-600"
                                        >
                                             {m.payNow}
                                        </a>
                                   )}
                                   {!cancelled && !toPay && (
                                        <ol aria-hidden className="mt-3 flex gap-1.5">
                                             {STEPS.map((s, i) => (
                                                  <li
                                                       key={s}
                                                       className={cn(
                                                            'h-1.5 flex-1 rounded-full',
                                                            i <= step ? 'bg-success' : 'bg-line',
                                                       )}
                                                  />
                                             ))}
                                        </ol>
                                   )}
                                   <ul className="mt-4 space-y-2 text-sm">
                                        {(order.items ?? []).map((item, i) => {
                                             const options = Array.isArray(item.options)
                                                  ? item.options.flatMap((o) =>
                                                         typeof o === 'object' &&
                                                         o &&
                                                         'choice' in o &&
                                                         isTranslatedText(o.choice)
                                                              ? [pickText(o.choice, locale)]
                                                              : [],
                                                    )
                                                  : []
                                             return (
                                                  <li key={item.id ?? i} className="flex gap-3">
                                                       <span className="tabular font-semibold text-ink">
                                                            {item.quantity}×
                                                       </span>
                                                       <span className="min-w-0 flex-1">
                                                            <span className="text-ink">
                                                                 {isTranslatedText(item.name)
                                                                      ? pickText(item.name, locale)
                                                                      : ''}
                                                            </span>
                                                            {options.length > 0 && (
                                                                 <span className="block text-xs text-ink-2">
                                                                      {options.join(' · ')}
                                                                 </span>
                                                            )}
                                                            {item.note && (
                                                                 <span className="block text-xs font-medium text-saffron-600">
                                                                      “{item.note}”
                                                                 </span>
                                                            )}
                                                       </span>
                                                       <span className="tabular text-ink-2">
                                                            {formatMoney(item.lineTotal)}
                                                       </span>
                                                  </li>
                                             )
                                        })}
                                   </ul>
                                   <p className="tabular mt-4 flex justify-between border-t border-line pt-3 text-sm font-bold text-ink">
                                        <span>{m.total}</span>
                                        <span>{formatMoney(order.total)}</span>
                                   </p>
                              </article>
                         )
                    })}
               </main>

               <div className="fixed inset-x-0 bottom-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                    <div className="mx-auto flex max-w-md gap-2">
                         <a
                              href={menuHref}
                              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-white text-sm font-semibold text-ink shadow-popover hover:bg-paper"
                         >
                              {orders.length > 0 ? (
                                   <Plus aria-hidden className="size-4" />
                              ) : (
                                   <Check aria-hidden className="size-4" />
                              )}
                              {m.orderMore}
                         </a>
                         {/* The table's bill, Request bill, and the receipt once paid (Module 3) */}
                         {orders.length > 0 && (
                              <a
                                   href={billHref}
                                   className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand-700 text-sm font-semibold text-white shadow-popover hover:bg-brand-800"
                              >
                                   <ReceiptText aria-hidden className="size-4" />
                                   {m.viewBill}
                              </a>
                         )}
                    </div>
               </div>
          </div>
     )
}
