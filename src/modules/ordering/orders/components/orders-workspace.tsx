'use client'

import { Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { type FloorTable, TableStatusLegend, toSeatItem } from '@/modules/tables/rules'
import { SeatLayer, type SeatMarker } from '@/shared/components/seat-layers'
import { toast } from '@/shared/components/toast'
import { ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { COLORS } from '@/shared/config/colors'
import { formatMoney, interpolate, plural } from '@/shared/i18n/format'
import { getLocaleConfig } from '@/shared/i18n/locales'
import { RESTAURANT_TIME_ZONE } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import type { OrderStatus } from '../../collections/orders/constants'
import { canMove, nextStatus } from '../../logic/lifecycle'
import { tableStatusOf } from '../../logic/table-status'
import { isLate, mostUrgent } from '../../logic/urgency'
import { setOrderStatus } from '../actions'
import type { StaffOrder, StaffSession } from '../data'

const TABS = ['new', 'preparing', 'ready', 'served', 'all'] as const
type Tab = (typeof TABS)[number]

const IN_TAB: Record<Tab, (s: OrderStatus) => boolean> = {
     new: (s) => s === 'pending',
     preparing: (s) => s === 'confirmed' || s === 'preparing',
     ready: (s) => s === 'ready',
     served: (s) => s === 'served',
     all: () => true,
}

/** Status chip colours (classes) */
const STATUS_CHIP: Record<OrderStatus, string> = {
     pending: 'bg-saffron-50 text-ink',
     confirmed: 'bg-progress/10 text-progress',
     preparing: 'bg-progress/10 text-progress',
     ready: 'bg-success/10 text-brand-700',
     served: 'bg-info/10 text-info',
     completed: 'bg-paper text-ink-2',
     cancelled: 'bg-error/10 text-error',
}

/** The marker's colour on the floor plan, by the order that needs staff most */
function markerColor(status: OrderStatus, late: boolean): Pick<SeatMarker, 'color' | 'textColor'> {
     if (late) return { color: COLORS.error }
     if (status === 'pending') return { color: COLORS['saffron-500'], textColor: COLORS.ink }
     if (status === 'ready') return { color: COLORS.success }
     return { color: COLORS.progress }
}

type View = 'floor' | 'orders' | 'detail'

/** The steps staff move an order to with one tap (Completed comes with the bill, Module 3) */
const ONE_TAP = ['confirmed', 'preparing', 'ready', 'served'] as const
type OneTap = (typeof ONE_TAP)[number]
const isOneTap = (s: OrderStatus | null): s is OneTap => ONE_TAP.some((x) => x === s)

/**
 * The Orders page's three parts (guide p.10 + the floor plan markers): floor plan (left) — tables
 * in their live colour, a marker on every table that needs staff, tap one to see only its orders;
 * order tasks (middle) — status tabs with counts, search, one-tap next step; order detail (right).
 * On phones the three parts are tabs. New orders pop up as a message.
 */
export function OrdersWorkspace({
     tables,
     orders,
     sessions,
     canEdit,
}: {
     tables: FloorTable[]
     orders: StaffOrder[]
     sessions: StaffSession[]
     canEdit: boolean
}) {
     const { m, locale } = useTranslations('ordering')
     const tablesText = useTranslations('tables').m
     const copy = m.staff
     const [tab, setTab] = useState<Tab>('new')
     const [query, setQuery] = useState('')
     const [tableId, setTableId] = useState<number | null>(null)
     const [orderId, setOrderId] = useState<number | null>(null)
     const [view, setView] = useState<View>('orders')
     const [cancelling, setCancelling] = useState<StaffOrder | null>(null)
     const [pending, startTransition] = useTransition()

     const zones = useMemo(() => [...new Set(tables.map((t) => t.zone))], [tables])
     const [zone, setZone] = useState(zones[0] ?? '')
     const labelOf = useMemo(() => new Map(tables.map((t) => [t.id, t.label])), [tables])

     // New orders → a message (not on the first load)
     const seen = useRef<Set<number> | null>(null)
     useEffect(() => {
          const ids = orders.filter((o) => o.status === 'pending').map((o) => o.id)
          if (seen.current) {
               for (const o of orders) {
                    if (o.status === 'pending' && !seen.current.has(o.id)) {
                         toast.info(
                              interpolate(copy.newOrder, {
                                   table: interpolate(copy.table, {
                                        label: labelOf.get(o.tableId) ?? '',
                                   }),
                              }),
                         )
                    }
               }
          }
          seen.current = new Set([...(seen.current ?? []), ...ids])
     }, [orders, copy, labelOf])

     // The floor plan: live colour, running bill, and a marker on tables that need staff
     const items = useMemo(
          () =>
               tables
                    .filter((t) => t.zone === zone)
                    .map((t) => {
                         const session = sessions.find((s) => s.tableId === t.id) ?? null
                         const tableOrders = orders.filter(
                              (o) => o.tableId === t.id && session && o.sessionId === session.id,
                         )
                         const urgent = mostUrgent(tableOrders)
                         const late = urgent ? isLate(urgent.status, urgent.waitMinutes) : false
                         return {
                              ...toSeatItem({
                                   ...t,
                                   status: tableStatusOf(
                                        session,
                                        tableOrders.map((o) => o.status),
                                   ),
                                   caption:
                                        session && session.total > 0
                                             ? formatMoney(session.total)
                                             : undefined,
                              }),
                              marker: urgent
                                   ? {
                                          text: `${copy.status[urgent.status]} · ${interpolate(
                                               copy.wait,
                                               {
                                                    count: urgent.waitMinutes,
                                               },
                                          )}`,
                                          pulse: urgent.status === 'pending',
                                          ...markerColor(urgent.status, late),
                                     }
                                   : undefined,
                         }
                    }),
          [tables, zone, sessions, orders, copy],
     )

     const search = query.trim().toLowerCase()
     const matches = (o: StaffOrder) =>
          (tableId === null || o.tableId === tableId) &&
          (!search ||
               o.number.toLowerCase().includes(search) ||
               (labelOf.get(o.tableId) ?? '').toLowerCase().includes(search) ||
               o.items.some((i) => i.name.toLowerCase().includes(search)))
     const counts = Object.fromEntries(
          TABS.map((t) => [t, orders.filter((o) => IN_TAB[t](o.status) && matches(o)).length]),
     )
     const list = orders.filter((o) => IN_TAB[tab](o.status) && matches(o))
     const chosen = orders.find((o) => o.id === orderId) ?? list[0] ?? null

     const move = (order: StaffOrder, status: OrderStatus) =>
          startTransition(async () => {
               const result = await setOrderStatus({ id: order.id, status })
               if (result.ok) toast.success(copy.updated)
               else toast.error(m.errors[result.error])
               setCancelling(null)
          })

     const time = (iso: string) =>
          new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
               hour: '2-digit',
               minute: '2-digit',
               hourCycle: 'h23',
               timeZone: RESTAURANT_TIME_ZONE,
          }).format(new Date(iso))

     const nextButton = (order: StaffOrder, size: 'sm' | 'md') => {
          const next = nextStatus(order.status)
          if (!canEdit || !isOneTap(next)) return null
          return (
               <button
                    type="button"
                    disabled={pending}
                    onClick={(e) => {
                         e.stopPropagation()
                         move(order, next)
                    }}
                    className={cn(
                         'rounded-xl bg-brand-700 font-semibold whitespace-nowrap text-white hover:bg-brand-800 disabled:opacity-60',
                         size === 'sm' ? 'h-8 px-3 text-xs' : 'h-11 px-5 text-sm',
                    )}
               >
                    {copy.next[next]}
               </button>
          )
     }

     const tableName = (id: number) => interpolate(copy.table, { label: labelOf.get(id) ?? '' })

     return (
          <div>
               {/* Phones: the three parts as tabs */}
               <div role="tablist" className="mb-3 flex gap-1 rounded-xl bg-paper p-1 lg:hidden">
                    {(['floor', 'orders', 'detail'] as const).map((v) => (
                         <button
                              key={v}
                              type="button"
                              role="tab"
                              aria-selected={view === v}
                              onClick={() => setView(v)}
                              className={cn(
                                   'h-9 flex-1 rounded-lg text-sm font-semibold',
                                   view === v ? 'bg-white text-ink shadow-sm' : 'text-ink-2',
                              )}
                         >
                              {v === 'floor'
                                   ? tablesText.views.floor
                                   : v === 'orders'
                                     ? copy.metaTitle
                                     : copy.activity}
                         </button>
                    ))}
               </div>

               <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.95fr)]">
                    {/* 1. Floor plan */}
                    <section
                         aria-label={interpolate(copy.floorLabel, { zone })}
                         className={cn(
                              'rounded-3xl border border-line bg-white p-3',
                              view !== 'floor' && 'hidden lg:block',
                         )}
                    >
                         {zones.length > 1 && (
                              <div className="mb-3 flex flex-wrap gap-1.5">
                                   {zones.map((z) => (
                                        <button
                                             key={z}
                                             type="button"
                                             aria-pressed={z === zone}
                                             onClick={() => setZone(z)}
                                             className={cn(
                                                  'h-8 rounded-full border px-3 text-xs font-semibold',
                                                  z === zone
                                                       ? 'border-brand-500 bg-brand-50 text-brand-700'
                                                       : 'border-line text-ink-2',
                                             )}
                                        >
                                             {z}
                                        </button>
                                   ))}
                              </div>
                         )}
                         <SeatLayer
                              mode="pick"
                              fit="items"
                              label={interpolate(copy.floorLabel, { zone })}
                              items={items}
                              selected={tableId}
                              onSelect={(id) => {
                                   setTableId(id)
                                   if (id !== null) setView('orders')
                              }}
                         />
                         <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <TableStatusLegend labels={tablesText.status} />
                              {tableId !== null && (
                                   <button
                                        type="button"
                                        onClick={() => setTableId(null)}
                                        className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-50 px-3 text-xs font-semibold text-brand-700"
                                   >
                                        {tableName(tableId)}
                                        <X aria-hidden className="size-3.5" />
                                        <span className="sr-only">{copy.showAll}</span>
                                   </button>
                              )}
                         </div>
                    </section>

                    {/* 2. Order tasks */}
                    <section
                         aria-label={copy.metaTitle}
                         className={cn(
                              'rounded-3xl border border-line bg-white',
                              view !== 'orders' && 'hidden lg:block',
                         )}
                    >
                         <div
                              role="tablist"
                              aria-label={copy.tabs.label}
                              className="flex gap-1 overflow-x-auto border-b border-line px-3"
                         >
                              {TABS.map((t) => (
                                   <button
                                        key={t}
                                        type="button"
                                        role="tab"
                                        aria-selected={tab === t}
                                        onClick={() => setTab(t)}
                                        className={cn(
                                             'flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-3 text-sm whitespace-nowrap',
                                             tab === t
                                                  ? 'border-brand-700 font-semibold text-ink'
                                                  : 'border-transparent text-ink-2',
                                        )}
                                   >
                                        {copy.tabs[t]}
                                        <span
                                             className={cn(
                                                  'tabular rounded-full px-1.5 text-[0.6875rem] font-bold',
                                                  t === 'new' && counts[t]
                                                       ? 'bg-saffron-500 text-ink'
                                                       : 'bg-paper text-ink-2',
                                             )}
                                        >
                                             {counts[t]}
                                        </span>
                                   </button>
                              ))}
                         </div>
                         <div className="p-3">
                              <label className="relative block">
                                   <span className="sr-only">{copy.search}</span>
                                   <Search
                                        aria-hidden
                                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                                   />
                                   <input
                                        type="search"
                                        value={query}
                                        onChange={(e) => setQuery(e.target.value)}
                                        placeholder={copy.search}
                                        className="h-10 w-full rounded-xl border border-line bg-white pr-3 pl-9 text-sm outline-none focus:border-brand-500"
                                   />
                              </label>
                         </div>
                         {list.length === 0 ? (
                              <p className="px-4 pb-6 text-sm text-ink-2">{copy.empty}</p>
                         ) : (
                              <ul aria-label={copy.tabs[tab]} className="space-y-2 px-3 pb-3">
                                   {list.map((o) => {
                                        const late = isLate(o.status, o.waitMinutes)
                                        return (
                                             <li key={o.id}>
                                                  <div
                                                       role="button"
                                                       tabIndex={0}
                                                       aria-label={`${o.short} · ${tableName(o.tableId)}`}
                                                       aria-current={
                                                            chosen?.id === o.id ? 'true' : undefined
                                                       }
                                                       onClick={() => {
                                                            setOrderId(o.id)
                                                            setView('detail')
                                                       }}
                                                       onKeyDown={(e) => {
                                                            if (
                                                                 e.key === 'Enter' ||
                                                                 e.key === ' '
                                                            ) {
                                                                 e.preventDefault()
                                                                 setOrderId(o.id)
                                                                 setView('detail')
                                                            }
                                                       }}
                                                       className={cn(
                                                            'flex cursor-pointer items-center gap-3 rounded-2xl border p-3 outline-none focus-visible:ring-3 focus-visible:ring-brand-300',
                                                            chosen?.id === o.id
                                                                 ? 'border-brand-500 bg-brand-50/40'
                                                                 : 'border-line hover:bg-paper',
                                                       )}
                                                  >
                                                       <div className="min-w-0 flex-1">
                                                            <p className="flex items-center gap-2 text-sm">
                                                                 <span className="tabular font-bold text-ink">
                                                                      {o.short}
                                                                 </span>
                                                                 <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-ink">
                                                                      {labelOf.get(o.tableId)}
                                                                 </span>
                                                                 <span
                                                                      className={cn(
                                                                           'tabular text-xs',
                                                                           late
                                                                                ? 'font-semibold text-error'
                                                                                : 'text-ink-2',
                                                                      )}
                                                                 >
                                                                      {interpolate(copy.wait, {
                                                                           count: o.waitMinutes,
                                                                      })}
                                                                 </span>
                                                            </p>
                                                            <p className="tabular mt-1 text-xs text-ink-2">
                                                                 {plural(
                                                                      locale,
                                                                      o.itemCount,
                                                                      copy.items,
                                                                 )}{' '}
                                                                 · {formatMoney(o.total)}
                                                            </p>
                                                       </div>
                                                       {tab === 'all' ? (
                                                            <span
                                                                 className={cn(
                                                                      'rounded-full px-2 py-0.5 text-xs font-semibold',
                                                                      STATUS_CHIP[o.status],
                                                                 )}
                                                            >
                                                                 {copy.status[o.status]}
                                                            </span>
                                                       ) : (
                                                            nextButton(o, 'sm')
                                                       )}
                                                  </div>
                                             </li>
                                        )
                                   })}
                              </ul>
                         )}
                         <p className="border-t border-line px-4 py-2 text-[0.6875rem] text-ink-2">
                              {copy.refresh}
                         </p>
                    </section>

                    {/* 3. Order detail */}
                    <section
                         aria-label={chosen ? chosen.number : copy.pickOrder}
                         className={cn(
                              'rounded-3xl border border-line bg-white p-4',
                              view !== 'detail' && 'hidden lg:block',
                         )}
                    >
                         {!chosen ? (
                              <p className="text-sm text-ink-2">{copy.pickOrder}</p>
                         ) : (
                              <>
                                   <div className="flex items-start justify-between gap-3">
                                        <div>
                                             <h2 className="tabular text-base font-bold text-ink">
                                                  {chosen.number}
                                             </h2>
                                             <p className="mt-0.5 text-sm text-ink-2">
                                                  {tableName(chosen.tableId)} ·{' '}
                                                  {time(chosen.placedAt)}
                                             </p>
                                        </div>
                                        <span
                                             className={cn(
                                                  'rounded-full px-2.5 py-1 text-xs font-semibold',
                                                  STATUS_CHIP[chosen.status],
                                             )}
                                        >
                                             {copy.status[chosen.status]}
                                        </span>
                                   </div>
                                   <ul className="mt-4 divide-y divide-line text-sm">
                                        {chosen.items.map((item, i) => (
                                             <li key={i} className="flex gap-3 py-2.5">
                                                  <span className="tabular font-bold text-ink">
                                                       {item.quantity}×
                                                  </span>
                                                  <span className="min-w-0 flex-1">
                                                       <span className="font-medium text-ink">
                                                            {item.name}
                                                       </span>
                                                       {item.options.length > 0 && (
                                                            <span className="block text-xs text-ink-2">
                                                                 {item.options.join(' · ')}
                                                            </span>
                                                       )}
                                                       {item.note && (
                                                            <span className="mt-0.5 block text-xs font-semibold text-saffron-600">
                                                                 “{item.note}”
                                                            </span>
                                                       )}
                                                  </span>
                                                  <span className="tabular text-ink-2">
                                                       {formatMoney(item.lineTotal)}
                                                  </span>
                                             </li>
                                        ))}
                                   </ul>
                                   {chosen.note && (
                                        <p className="mt-2 rounded-xl bg-saffron-50 px-3 py-2 text-sm text-ink">
                                             <span className="font-semibold">{copy.note}:</span>{' '}
                                             {chosen.note}
                                        </p>
                                   )}
                                   <dl className="tabular mt-3 space-y-1 border-t border-line pt-3 text-sm">
                                        <div className="flex justify-between text-ink-2">
                                             <dt>{copy.subtotal}</dt>
                                             <dd>{formatMoney(chosen.subtotal)}</dd>
                                        </div>
                                        {chosen.serviceCharge > 0 && (
                                             <div className="flex justify-between text-ink-2">
                                                  <dt>{copy.serviceCharge}</dt>
                                                  <dd>{formatMoney(chosen.serviceCharge)}</dd>
                                             </div>
                                        )}
                                        {chosen.vat > 0 && (
                                             <div className="flex justify-between text-ink-2">
                                                  <dt>{copy.vat}</dt>
                                                  <dd>{formatMoney(chosen.vat)}</dd>
                                             </div>
                                        )}
                                        <div className="flex justify-between font-bold text-ink">
                                             <dt>{copy.total}</dt>
                                             <dd>{formatMoney(chosen.total)}</dd>
                                        </div>
                                   </dl>
                                   {canEdit && (
                                        <div className="mt-4 flex flex-wrap gap-2">
                                             {nextButton(chosen, 'md')}
                                             {canMove(chosen.status, 'cancelled') && (
                                                  <button
                                                       type="button"
                                                       disabled={pending}
                                                       onClick={() => setCancelling(chosen)}
                                                       className="h-11 rounded-xl border border-line px-4 text-sm font-semibold text-error hover:bg-error/5"
                                                  >
                                                       {copy.cancel}
                                                  </button>
                                             )}
                                        </div>
                                   )}
                                   <h3 className="mt-5 text-xs font-semibold tracking-wide text-ink-2 uppercase">
                                        {copy.activity}
                                   </h3>
                                   <ol className="mt-2 space-y-1.5 text-xs text-ink-2">
                                        {[...chosen.activity].reverse().map((a, i) => (
                                             <li key={i} className="flex gap-2">
                                                  <span className="tabular w-11 shrink-0">
                                                       {time(a.at)}
                                                  </span>
                                                  <span>
                                                       <span className="font-semibold text-ink">
                                                            {copy.status[a.status]}
                                                       </span>{' '}
                                                       · {a.by}
                                                  </span>
                                             </li>
                                        ))}
                                   </ol>
                              </>
                         )}
                    </section>
               </div>

               <TokScanModal
                    title={copy.cancelTitle}
                    description={copy.cancelBody}
                    role="alertdialog"
                    size="sm"
                    hideClose
                    isOpen={cancelling !== null}
                    onOpenChange={(open) => !open && !pending && setCancelling(null)}
               >
                    <ModalFooter bordered={false}>
                         <button
                              type="button"
                              onClick={() => setCancelling(null)}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {copy.keep}
                         </button>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => cancelling && move(cancelling, 'cancelled')}
                              className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                         >
                              {copy.cancel}
                         </button>
                    </ModalFooter>
               </TokScanModal>
          </div>
     )
}
