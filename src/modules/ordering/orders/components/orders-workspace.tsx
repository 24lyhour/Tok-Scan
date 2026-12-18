'use client'

import { BellRing, ChevronRight, Clock, History, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { type FloorTable, TableStatusLegend, toSeatItem } from '@/modules/tables/rules'
import { SeatLayer, type SeatMarker } from '@/shared/components/seat-layers'
import { toast } from '@/shared/components/toast'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { COLORS } from '@/shared/config/colors'
import { formatMoney, interpolate, plural } from '@/shared/i18n/format'
import { getLocaleConfig } from '@/shared/i18n/locales'
import { RESTAURANT_TIME_ZONE } from '@/shared/lib/time'
import { cn } from '@/shared/lib/utils'

import type { OrderStatus } from '../../collections/orders/constants'
import { KitchenTicketButton } from '../../kitchen/components/kitchen-ticket-button'
import { kitchenGets } from '../../logic/kitchen'
import { canMove, nextTap } from '../../logic/lifecycle'
import { tableStatusOf } from '../../logic/table-status'
import { isLate, mostUrgent } from '../../logic/urgency'
import { canCloseVisit, isSettled } from '../../logic/visits'
import { closeTable, setOrderStatus } from '../actions'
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

/**
 * The tab to show when staff pick a table: where its most urgent order is (Ready before New…),
 * else its served orders, else everything of today.
 */
function tabForTable(tableOrders: readonly StaffOrder[]): Tab {
     const status =
          mostUrgent(tableOrders)?.status ?? tableOrders.find((o) => o.status === 'served')?.status
     return (status && TABS.find((t) => t !== 'all' && IN_TAB[t](status))) || 'all'
}

/** No table: Takeaway / Dine-in, then who it is for ("Dine-in · Dara") */
const noTableNameOf = (
     o: Pick<StaffOrder, 'eatIn' | 'guestTag'>,
     copy: { dining: string; takeaway: string },
) => [o.eatIn ? copy.dining : copy.takeaway, o.guestTag].filter(Boolean).join(' · ')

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

type View = 'floor' | 'orders'

/** The steps staff move an order to with one tap (Completed comes with the bill, Module 3) */
const ONE_TAP = ['confirmed', 'preparing', 'ready', 'served'] as const
type OneTap = (typeof ONE_TAP)[number]
const isOneTap = (s: OrderStatus | null): s is OneTap => ONE_TAP.some((x) => x === s)

/**
 * The Orders page (guide p.10 + the floor plan markers), a grid: the floor plan (2/3) — tables in
 * their live colour, a marker on every table that needs staff, tap one to see only its orders —
 * and the order tasks (1/3) — status tabs with counts, search, cards with a one-tap next step.
 * Smaller screens: the list goes under the plan (2 cards per row); phones: floor plan / orders
 * tabs. An order opens in a side panel (detail, cancel, activity). New orders pop up.
 */
export function OrdersWorkspace({
     tables,
     orders,
     sessions,
     canEdit,
     canPay,
     earlier,
}: {
     tables: FloorTable[]
     orders: StaffOrder[]
     sessions: StaffSession[]
     /** Visits left open from an earlier business day (not listed here; the POS has them) */
     earlier: number
     canEdit: boolean
     /** May take payments: "Take payment" opens Billing with this table (Module 3) */
     canPay: boolean
}) {
     const { m, locale } = useTranslations('ordering')
     const tablesText = useTranslations('tables').m
     const copy = m.staff
     const noTableName = (o: StaffOrder) => noTableNameOf(o, copy)
     const [tab, setTab] = useState<Tab>('new')
     const [query, setQuery] = useState('')
     const [tableId, setTableId] = useState<number | null>(null)
     const [orderId, setOrderId] = useState<number | null>(null)
     const [view, setView] = useState<View>('orders')
     const [cancelling, setCancelling] = useState<StaffOrder | null>(null)
     // The visit the "Close table" dialog was opened for (not whatever a refresh shows next)
     const [closing, setClosing] = useState<StaffSession | null>(null)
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
                                   table: o.takeaway
                                        ? noTableNameOf(o, copy)
                                        : interpolate(copy.table, {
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
               (o.takeaway ? noTableName(o) : (labelOf.get(o.tableId) ?? ''))
                    .toLowerCase()
                    .includes(search) ||
               o.items.some((i) => i.name.toLowerCase().includes(search)))
     const counts = Object.fromEntries(
          TABS.map((t) => [t, orders.filter((o) => IN_TAB[t](o.status) && matches(o)).length]),
     )
     const list = orders.filter((o) => IN_TAB[tab](o.status) && matches(o))
     // The order open in the side panel (none = panel closed)
     const chosen = orders.find((o) => o.id === orderId) ?? null

     const move = (order: StaffOrder, status: OrderStatus) =>
          startTransition(async () => {
               const result = await setOrderStatus({ id: order.id, status })
               if (result.ok) {
                    toast.success(copy.updated)
                    // Accepted after checking it in the panel: done with it, back to the list
                    if (order.status === 'pending' && status !== 'cancelled') setOrderId(null)
               } else toast.error(m.errors[result.error])
               setCancelling(null)
          })

     // The picked table's open visit: its running bill, and whether it can be closed now
     const visit = tableId === null ? null : (sessions.find((s) => s.tableId === tableId) ?? null)
     // Close table only at $0 (Module 3): nothing in progress, nothing served left to pay
     const visitStatuses =
          visit === null ? [] : orders.filter((o) => o.sessionId === visit.id).map((o) => o.status)
     const visitClosable = visit !== null && isSettled(visitStatuses)
     const closeBlocked = canCloseVisit(visitStatuses) ? copy.closeUnpaid : copy.closeBusy

     const endVisit = (target: StaffSession) =>
          startTransition(async () => {
               const result = await closeTable({ sessionId: target.id })
               if (result.ok) {
                    toast.success(interpolate(copy.closed, { table: tableName(target.tableId) }))
                    setTableId(null)
               } else toast.error(m.errors[result.error])
               setClosing(null)
          })
     // Only while that same visit is still the table's open one (closed elsewhere → dialog goes)
     const closingNow = closing !== null && visit?.id === closing.id ? closing : null

     const time = (iso: string) =>
          new Intl.DateTimeFormat(getLocaleConfig(locale).intl, {
               hour: '2-digit',
               minute: '2-digit',
               hourCycle: 'h23',
               timeZone: RESTAURANT_TIME_ZONE,
          }).format(new Date(iso))

     const nextButton = (order: StaffOrder, size: 'sm' | 'lg') => {
          const next = nextTap(order.status)
          if (!canEdit || !isOneTap(next)) return null
          // A new order is checked before it is accepted: in the list, Accept opens its detail
          // (dishes, options, notes); the panel's Accept is the one that sends it to the kitchen
          const review = size === 'sm' && order.status === 'pending'
          return (
               <button
                    type="button"
                    disabled={pending}
                    onClick={(e) => {
                         e.stopPropagation()
                         if (review) setOrderId(order.id)
                         else move(order, next)
                    }}
                    className={cn(
                         'rounded-xl bg-brand-700 font-semibold whitespace-nowrap text-white hover:bg-brand-800 disabled:opacity-60',
                         size === 'sm'
                              ? 'h-8 px-3 text-xs'
                              : 'h-12 px-6 text-[0.9375rem] sm:flex-1',
                    )}
               >
                    {/* A new order's tap is Accept (it starts cooking at once) */}
                    {order.status === 'pending' ? copy.next.confirmed : copy.next[next]}
               </button>
          )
     }

     // 0 = no table: a takeaway taken on the POS
     const tableName = (id: number) =>
          id === 0 ? copy.takeaway : interpolate(copy.table, { label: labelOf.get(id) ?? '' })

     return (
          <div>
               {/* Yesterday's leftovers are not mixed with today's: they are settled on the POS */}
               {earlier > 0 && (
                    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl border border-error/30 bg-error/5 px-4 py-3 text-sm text-ink">
                         <History aria-hidden className="size-4 shrink-0 text-error" />
                         <p className="min-w-0 flex-1">{plural(locale, earlier, copy.earlier)}</p>
                         {canPay && (
                              <Link
                                   href={`${APP_ROUTES.pos}?panel=earlier`}
                                   className="inline-flex items-center gap-1 font-semibold text-error hover:underline"
                              >
                                   {copy.earlierOpen}
                                   <ChevronRight aria-hidden className="size-4" />
                              </Link>
                         )}
                    </div>
               )}
               {/* Phones: floor plan and orders as tabs */}
               <div role="tablist" className="mb-3 flex gap-1 rounded-xl bg-paper p-1 lg:hidden">
                    {(['floor', 'orders'] as const).map((v) => (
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
                              {v === 'floor' ? tablesText.views.floor : copy.metaTitle}
                         </button>
                    ))}
               </div>

               <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(22rem,1fr)]">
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
                                   if (id === null) return
                                   setView('orders')
                                   // Open the tab where this table's orders are (e.g. Ready)
                                   setTab(tabForTable(orders.filter((o) => o.tableId === id)))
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
                              // Desktop: stays in view next to the floor plan while the page scrolls
                              'rounded-3xl border border-line bg-white xl:sticky xl:top-4',
                              view !== 'orders' && 'hidden lg:block',
                         )}
                    >
                         {/* The picked table's visit: running bill + Close table (guests have left) */}
                         {visit && (
                              <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
                                   <div className="min-w-0 flex-1">
                                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                                             {tableName(visit.tableId)}
                                             {visit.status === 'awaiting_payment' && (
                                                  <span className="inline-flex items-center gap-1 rounded-full bg-saffron-100 px-2 py-0.5 text-xs font-semibold">
                                                       <BellRing aria-hidden className="size-3" />
                                                       {copy.billRequested}
                                                  </span>
                                             )}
                                        </p>
                                        <p className="tabular text-xs text-ink-2">
                                             {copy.bill} · {formatMoney(visit.total)}
                                        </p>
                                   </div>
                                   {canPay && (
                                        <Link
                                             href={`${APP_ROUTES.pos}?visit=${visit.id}`}
                                             className="flex h-9 items-center rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                                        >
                                             {copy.takePayment}
                                        </Link>
                                   )}
                                   {canEdit && (
                                        <button
                                             type="button"
                                             disabled={pending}
                                             // Not `disabled` when busy: it stays focusable, so the
                                             // reason below is read out
                                             aria-disabled={!visitClosable || undefined}
                                             aria-describedby={
                                                  visitClosable ? undefined : 'close-table-busy'
                                             }
                                             onClick={() => visitClosable && setClosing(visit)}
                                             className="h-9 rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent"
                                        >
                                             {copy.closeTable}
                                        </button>
                                   )}
                                   {canEdit && !visitClosable && (
                                        <p
                                             id="close-table-busy"
                                             className="w-full text-xs text-ink-2"
                                        >
                                             {closeBlocked}
                                        </p>
                                   )}
                              </div>
                         )}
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
                              <ul
                                   aria-label={copy.tabs[tab]}
                                   className="grid gap-2 px-3 pb-3 sm:grid-cols-2 xl:grid-cols-1"
                              >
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
                                                       }}
                                                       onKeyDown={(e) => {
                                                            if (
                                                                 e.key === 'Enter' ||
                                                                 e.key === ' '
                                                            ) {
                                                                 e.preventDefault()
                                                                 setOrderId(o.id)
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
                                                                      {o.takeaway
                                                                           ? noTableName(o)
                                                                           : labelOf.get(o.tableId)}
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
               </div>

               {/* 3. Order detail — a side panel, so the floor plan and the list stay big. Brand header,
                   the details scroll, the next step stays at the bottom (thumb zone). */}
               <TokScanModal
                    tone="brand"
                    title={chosen?.number ?? ''}
                    description={
                         chosen
                              ? `${tableName(chosen.tableId)} · ${time(chosen.placedAt)}`
                              : undefined
                    }
                    placement="right"
                    isOpen={chosen !== null}
                    onOpenChange={(open) => !open && setOrderId(null)}
               >
                    {chosen && (
                         <>
                              <ModalBody className="space-y-5 py-5">
                                   {/* At a glance: status, how long it has waited, how much */}
                                   <div className="flex flex-wrap items-center gap-2">
                                        <span
                                             className={cn(
                                                  'inline-flex rounded-full px-2.5 py-1 text-xs font-semibold',
                                                  STATUS_CHIP[chosen.status],
                                             )}
                                        >
                                             {copy.status[chosen.status]}
                                        </span>
                                        <span
                                             className={cn(
                                                  'tabular inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold',
                                                  isLate(chosen.status, chosen.waitMinutes)
                                                       ? 'bg-error/10 text-error'
                                                       : 'bg-paper text-ink-2',
                                             )}
                                        >
                                             <Clock aria-hidden className="size-3.5" />
                                             {interpolate(copy.wait, { count: chosen.waitMinutes })}
                                        </span>
                                        <span className="tabular ml-auto text-xs font-medium text-ink-2">
                                             {plural(locale, chosen.itemCount, copy.items)}
                                        </span>
                                   </div>

                                   <ul className="divide-y divide-line rounded-2xl border border-line">
                                        {chosen.items.map((item, i) => (
                                             <li
                                                  key={i}
                                                  className="flex items-start gap-3 px-4 py-3"
                                             >
                                                  <span className="tabular flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-saffron-50 px-1.5 text-xs font-bold text-ink ring-1 ring-saffron-100">
                                                       {item.quantity}×
                                                  </span>
                                                  <span className="min-w-0 flex-1 pt-0.5 text-sm">
                                                       <span className="font-semibold text-ink">
                                                            {item.name}
                                                       </span>
                                                       {item.options.length > 0 && (
                                                            <span className="block text-xs text-ink-2">
                                                                 {item.options.join(' · ')}
                                                            </span>
                                                       )}
                                                       {item.note && (
                                                            <span className="mt-1 inline-flex rounded-md bg-saffron-50 px-1.5 py-0.5 text-xs font-semibold text-ink">
                                                                 “{item.note}”
                                                            </span>
                                                       )}
                                                  </span>
                                                  <span className="tabular pt-0.5 text-sm font-medium text-ink">
                                                       {formatMoney(item.lineTotal)}
                                                  </span>
                                             </li>
                                        ))}
                                   </ul>

                                   {chosen.note && (
                                        <p className="rounded-2xl border-l-4 border-saffron-500 bg-saffron-50 px-4 py-3 text-sm text-ink">
                                             <span className="font-semibold">{copy.note}:</span>{' '}
                                             {chosen.note}
                                        </p>
                                   )}

                                   <dl className="tabular space-y-1.5 rounded-2xl bg-saffron-50 px-4 py-3 text-sm ring-1 ring-saffron-100">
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
                                        <div className="flex items-baseline justify-between border-t border-saffron-100 pt-2 font-bold text-ink">
                                             <dt>{copy.total}</dt>
                                             <dd className="text-lg">
                                                  {formatMoney(chosen.total)}
                                             </dd>
                                        </div>
                                   </dl>

                                   <section aria-labelledby="order-activity">
                                        <h3
                                             id="order-activity"
                                             className="text-[0.6875rem] font-semibold tracking-wider text-ink-2 uppercase"
                                        >
                                             {copy.activity}
                                        </h3>
                                        {/* A timeline, newest first */}
                                        <ol className="mt-3 ml-1 space-y-3 border-l border-line pl-4">
                                             {[...chosen.activity].reverse().map((a, i) => (
                                                  <li key={i} className="relative">
                                                       <span
                                                            aria-hidden
                                                            className={cn(
                                                                 'absolute top-1.5 -left-5.25 size-2.5 rounded-full ring-4 ring-card',
                                                                 i === 0
                                                                      ? 'bg-brand-500'
                                                                      : 'bg-line',
                                                            )}
                                                       />
                                                       <p className="text-sm text-ink-2">
                                                            <span className="font-semibold text-ink">
                                                                 {copy.status[a.status]}
                                                            </span>{' '}
                                                            · {a.by}
                                                       </p>
                                                       {a.note && (
                                                            <p className="text-xs text-ink-2">
                                                                 {a.note}
                                                            </p>
                                                       )}
                                                       <p className="tabular text-xs text-ink-2">
                                                            {time(a.at)}
                                                       </p>
                                                  </li>
                                             ))}
                                        </ol>
                                   </section>
                              </ModalBody>

                              {/* The actions, always at the bottom */}
                              {((canEdit &&
                                   (isOneTap(nextTap(chosen.status)) ||
                                        canMove(chosen.status, 'cancelled'))) ||
                                   kitchenGets(chosen)) && (
                                   <ModalFooter className="mt-0 bg-card">
                                        {/* Its paper ticket again (it didn't print, or a copy) */}
                                        {kitchenGets(chosen) && (
                                             <KitchenTicketButton
                                                  orderId={chosen.id}
                                                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-line px-4 text-[0.9375rem] font-semibold text-ink hover:bg-paper sm:mr-auto"
                                             />
                                        )}
                                        {canEdit && canMove(chosen.status, 'cancelled') && (
                                             <button
                                                  type="button"
                                                  disabled={pending}
                                                  onClick={() => setCancelling(chosen)}
                                                  className="h-12 rounded-xl border border-line px-5 text-[0.9375rem] font-semibold text-error hover:bg-error/5 disabled:opacity-60"
                                             >
                                                  {copy.cancel}
                                             </button>
                                        )}
                                        {nextButton(chosen, 'lg')}
                                   </ModalFooter>
                              )}
                         </>
                    )}
               </TokScanModal>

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

               <TokScanModal
                    title={interpolate(copy.closeTitle, {
                         table: closingNow ? tableName(closingNow.tableId) : '',
                    })}
                    description={copy.closeBody}
                    role="alertdialog"
                    size="sm"
                    hideClose
                    isOpen={closingNow !== null}
                    onOpenChange={(open) => !open && !pending && setClosing(null)}
               >
                    <ModalFooter bordered={false}>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => setClosing(null)}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60"
                         >
                              {copy.keepOpen}
                         </button>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => closingNow && endVisit(closingNow)}
                              className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                         >
                              {copy.closeTable}
                         </button>
                    </ModalFooter>
               </TokScanModal>
          </div>
     )
}
