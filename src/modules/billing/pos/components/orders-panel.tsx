'use client'

import { ChevronDown, ReceiptText, Search, ShoppingBag, UtensilsCrossed } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { useTranslations } from '@/i18n/client'
import { KitchenTicketButton } from '@/modules/ordering/client'
import { kitchenGets, type OrderStatus } from '@/modules/ordering/rules'
import { StatusPill, type StatusTone } from '@/shared/components/ui/status-pill'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatMoney, formatTime, interpolate, localizeDigits, plural } from '@/shared/i18n/format'
import { clockAtRestaurant } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import type { PosOrderRow } from '../../desk/data'
import { posHref } from '../href'

const TABS = ['all', 'active', 'done', 'cancelled'] as const
type Tab = (typeof TABS)[number]

const ACTIVE: readonly OrderStatus[] = ['pending', 'confirmed', 'preparing', 'ready']
const inTab = (status: OrderStatus, tab: Tab) =>
     tab === 'all' ||
     (tab === 'active'
          ? ACTIVE.includes(status)
          : tab === 'done'
            ? status === 'served' || status === 'completed'
            : status === 'cancelled')

const TONE: Record<OrderStatus, StatusTone> = {
     pending: 'warning',
     confirmed: 'progress',
     preparing: 'progress',
     ready: 'success',
     served: 'neutral',
     completed: 'neutral',
     cancelled: 'error',
}

const BUTTON =
     'inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-brand-300'

/**
 * The POS Orders panel (`panel=orders`, decided 2026-12-04): today's orders at this branch without
 * leaving the POS — tabs All / In progress / Served / Cancelled, a search (number, table, dish),
 * newest first. Each order: its number, where (table, Takeaway, Dine-in), status, total and time;
 * tap it for its dishes and actions. Actions: **Open bill** (its ticket on the POS, while not paid),
 * **Receipt** (the printed receipt, once paid, in a new tab) and **Kitchen ticket** (its paper
 * ticket again: the fallback when it didn't print by itself).
 */
export function OrdersPanel({ rows }: { rows: PosOrderRow[] }) {
     const { m, locale } = useTranslations('billing')
     const ordering = useTranslations('ordering').m
     const copy = m.pos.orders
     const [tab, setTab] = useState<Tab>('all')
     const [q, setQ] = useState('')
     // The order whose dishes and actions are shown (one at a time)
     const [opened, setOpened] = useState<number | null>(null)

     const where = (r: PosOrderRow) =>
          r.takeaway
               ? [r.eatIn ? m.pos.saleType.dining : m.pos.saleType.takeaway, r.guestTag]
                      .filter(Boolean)
                      .join(' · ')
               : interpolate(m.desk.table, { label: r.label })

     const shown = useMemo(() => {
          const needle = q.trim().toLowerCase()
          return rows.filter(
               (r) =>
                    inTab(r.status, tab) &&
                    (!needle ||
                         r.number.toLowerCase().includes(needle) ||
                         r.label.toLowerCase().includes(needle) ||
                         r.guestTag.toLowerCase().includes(needle) ||
                         r.items.some((i) => i.name.toLowerCase().includes(needle))),
          )
     }, [rows, tab, q])

     return (
          <div className="space-y-3">
               <div
                    role="tablist"
                    aria-label={copy.title}
                    className="grid grid-cols-4 gap-1 rounded-xl bg-paper p-1"
               >
                    {TABS.map((t) => (
                         <button
                              key={t}
                              type="button"
                              role="tab"
                              aria-selected={t === tab}
                              onClick={() => setTab(t)}
                              className={cn(
                                   'flex h-9 items-center justify-center gap-1 rounded-lg px-1 text-xs font-semibold',
                                   t === tab
                                        ? 'bg-white text-brand-700 shadow-sm'
                                        : 'text-ink-2 hover:text-ink',
                              )}
                         >
                              <span className="truncate">{copy.tabs[t]}</span>
                              <span className="tabular text-ink-3">
                                   {localizeDigits(
                                        rows.filter((r) => inTab(r.status, t)).length,
                                        locale,
                                   )}
                              </span>
                         </button>
                    ))}
               </div>
               <label className="relative block">
                    <span className="sr-only">{copy.search}</span>
                    <Search
                         aria-hidden
                         className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                    />
                    <input
                         type="search"
                         value={q}
                         onChange={(e) => setQ(e.target.value)}
                         placeholder={copy.search}
                         className="h-10 w-full rounded-xl border border-line bg-white pr-3 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
                    />
               </label>

               {shown.length === 0 ? (
                    <p className="py-6 text-center text-sm text-ink-2">
                         {rows.length === 0 ? copy.empty : copy.noMatch}
                    </p>
               ) : (
                    <ul className="space-y-2">
                         {shown.map((r) => (
                              <li key={r.id}>
                                   <div
                                        className={cn(
                                             'rounded-2xl border bg-white',
                                             opened === r.id
                                                  ? 'border-brand-700/40'
                                                  : 'border-line',
                                        )}
                                   >
                                        <button
                                             type="button"
                                             aria-expanded={opened === r.id}
                                             aria-controls={`pos-order-${r.id}`}
                                             onClick={() =>
                                                  setOpened(opened === r.id ? null : r.id)
                                             }
                                             className="flex w-full items-center gap-3 rounded-2xl p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-brand-300"
                                        >
                                             <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-700 text-xs font-bold text-white">
                                                  {r.takeaway ? (
                                                       r.eatIn ? (
                                                            <UtensilsCrossed
                                                                 aria-hidden
                                                                 className="size-4"
                                                            />
                                                       ) : (
                                                            <ShoppingBag
                                                                 aria-hidden
                                                                 className="size-4"
                                                            />
                                                       )
                                                  ) : (
                                                       r.label
                                                  )}
                                             </span>
                                             <span className="min-w-0 flex-1 leading-snug">
                                                  <span className="block truncate font-semibold text-ink">
                                                       #{r.short} · {where(r)}
                                                  </span>
                                                  <span className="tabular block text-xs text-ink-2">
                                                       {formatTime(
                                                            clockAtRestaurant(new Date(r.placedAt))
                                                                 .time,
                                                            locale,
                                                       )}{' '}
                                                       ·{' '}
                                                       {plural(
                                                            locale,
                                                            r.itemCount,
                                                            ordering.staff.items,
                                                       )}
                                                  </span>
                                             </span>
                                             <span className="shrink-0 text-right leading-snug">
                                                  <span className="tabular block font-semibold text-ink">
                                                       {formatMoney(r.total, 'USD', {
                                                            cents: true,
                                                       })}
                                                  </span>
                                                  <StatusPill tone={TONE[r.status]}>
                                                       {r.invoice
                                                            ? copy.paid
                                                            : ordering.staff.status[r.status]}
                                                  </StatusPill>
                                             </span>
                                             <ChevronDown
                                                  aria-hidden
                                                  className={cn(
                                                       'size-4 shrink-0 text-ink-3 transition-transform',
                                                       opened === r.id && 'rotate-180',
                                                  )}
                                             />
                                        </button>
                                        {opened === r.id && (
                                             <div
                                                  id={`pos-order-${r.id}`}
                                                  className="space-y-3 border-t border-line px-3 pt-2 pb-3"
                                             >
                                                  <ul className="space-y-1 text-sm">
                                                       {r.items.map((item, i) => (
                                                            <li
                                                                 key={i}
                                                                 className="flex justify-between gap-3"
                                                            >
                                                                 <span className="min-w-0 text-ink">
                                                                      <span className="tabular font-semibold">
                                                                           {localizeDigits(
                                                                                item.quantity,
                                                                                locale,
                                                                           )}
                                                                           ×
                                                                      </span>{' '}
                                                                      {item.name}
                                                                      {(item.options.length > 0 ||
                                                                           item.note) && (
                                                                           <span className="block text-xs text-ink-3">
                                                                                {[
                                                                                     ...item.options,
                                                                                     item.note,
                                                                                ]
                                                                                     .filter(
                                                                                          Boolean,
                                                                                     )
                                                                                     .join(' · ')}
                                                                           </span>
                                                                      )}
                                                                 </span>
                                                                 <span className="tabular shrink-0 text-ink-2">
                                                                      {formatMoney(
                                                                           item.lineTotal,
                                                                           'USD',
                                                                           { cents: true },
                                                                      )}
                                                                 </span>
                                                            </li>
                                                       ))}
                                                  </ul>
                                                  {r.note && (
                                                       <p className="rounded-xl bg-paper px-3 py-2 text-xs text-ink-2">
                                                            {r.note}
                                                       </p>
                                                  )}
                                                  {(r.openVisit || r.invoice || kitchenGets(r)) && (
                                                       <div className="flex flex-wrap gap-2">
                                                            {r.openVisit && (
                                                                 <Link
                                                                      href={posHref({
                                                                           visit: r.openVisit,
                                                                      })}
                                                                      scroll={false}
                                                                      className={cn(
                                                                           BUTTON,
                                                                           'border-brand-700 bg-brand-700 text-white hover:bg-brand-800',
                                                                      )}
                                                                 >
                                                                      {copy.openBill}
                                                                 </Link>
                                                            )}
                                                            {r.invoice && (
                                                                 <a
                                                                      href={APP_ROUTES.receipt(
                                                                           r.invoice,
                                                                      )}
                                                                      target="_blank"
                                                                      rel="noopener"
                                                                      className={cn(
                                                                           BUTTON,
                                                                           'border-line text-ink hover:bg-paper',
                                                                      )}
                                                                 >
                                                                      <ReceiptText
                                                                           aria-hidden
                                                                           className="size-4"
                                                                      />
                                                                      {copy.receipt} · {r.invoice}
                                                                 </a>
                                                            )}
                                                            {/* Its paper ticket again (it didn't
                                                                print, or a copy) */}
                                                            {kitchenGets(r) && (
                                                                 <KitchenTicketButton
                                                                      orderId={r.id}
                                                                      className={cn(
                                                                           BUTTON,
                                                                           'border-line text-ink hover:bg-paper',
                                                                      )}
                                                                 />
                                                            )}
                                                       </div>
                                                  )}
                                             </div>
                                        )}
                                   </div>
                              </li>
                         ))}
                    </ul>
               )}
          </div>
     )
}
