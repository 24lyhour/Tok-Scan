'use client'

import { ArrowLeft, Minus, Plus, Search, Send } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import type { MenuDish } from '@/modules/catalog/rules'
import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import { ORDER_LIMITS } from '../../collections/orders/constants'
import { CartProvider, useCart } from '../../guest/components/cart'
import { DishSheet } from '../../guest/components/dish-sheet'
import { placeStaffOrder } from '../actions'
import type { OrderPadData } from '../data'

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/**
 * The POS order pad (guide p.14 "Edit order"): staff take an order for a table — walk-ins, guests
 * without a phone, one more round. The menu on the left (category chips, search; a dish with
 * options opens its sheet first), the order on the right with quantities and a note, then "Send
 * to kitchen". The lines stay in this browser per table until sent; the server prices them.
 */
export function OrderPad({
     pad,
     tableName,
     tables,
     backHref,
     doneHref,
}: {
     pad: OrderPadData
     /** "Table 07" (a fixed table) */
     tableName: string
     /**
      * "New order": the table is optional — these tables to choose from (free ones first), or none
      * (a customer with no table: its own bill, no service charge)
      */
     tables?: { id: number; label: string; busy: boolean }[]
     /** "Back to the bill" */
     backHref: string
     /** Where to go once sent — its bill: `{visit}` is replaced by the order's visit */
     doneHref: string
}) {
     return (
          <CartProvider storageKey={`tok-scan:pos:${tables ? 'new' : (pad.tableId ?? 'takeaway')}`}>
               <Pad
                    pad={pad}
                    tableName={tableName}
                    tables={tables}
                    backHref={backHref}
                    doneHref={doneHref}
               />
          </CartProvider>
     )
}

function Pad({
     pad,
     tableName,
     tables,
     backHref,
     doneHref,
}: {
     pad: OrderPadData
     tableName: string
     tables?: { id: number; label: string; busy: boolean }[]
     backHref: string
     doneHref: string
}) {
     const { m, locale } = useTranslations('ordering')
     const copy = m.pad
     const cart = useCart()
     const router = useRouter()
     const [category, setCategory] = useState<number | null>(null)
     const [query, setQuery] = useState('')
     const [sheet, setSheet] = useState<MenuDish | null>(null)
     const [pending, startTransition] = useTransition()
     // "New order": no table until one is chosen
     const [chosen, setChosen] = useState<number | null>(null)
     const tableId = tables ? chosen : pad.tableId
     const sentTo = tables
          ? chosen === null
               ? m.staff.takeaway
               : interpolate(m.staff.table, {
                      label: tables.find((t) => t.id === chosen)?.label ?? '',
                 })
          : tableName

     const q = query.trim().toLowerCase()
     const dishes = pad.categories
          .filter((c) => category === null || c.id === category)
          .flatMap((c) => c.dishes)
          .filter((d) => !q || pickText(d.name, locale).toLowerCase().includes(q))
     const estimate = cart.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0)

     const add = (dish: MenuDish) => {
          if (dish.optionGroups.length > 0) return setSheet(dish)
          cart.add({
               dish: dish.id,
               name: dish.name,
               optionNames: [],
               choices: [],
               unitPrice: dish.price,
               quantity: 1,
               note: '',
          })
     }

     const send = () =>
          startTransition(async () => {
               const result = await placeStaffOrder({
                    tableId,
                    lines: cart.lines.map(({ dish, quantity, choices, note }) => ({
                         dish,
                         quantity,
                         choices,
                         note,
                    })),
                    note: cart.note.trim(),
               })
               if (!result.ok) {
                    toast.error(
                         result.error === 'invalidTable' ? copy.noTable : m.errors[result.error],
                    )
                    return
               }
               cart.clear()
               toast.success(
                    interpolate(copy.sent, { number: result.number.slice(-4), table: sentTo }),
               )
               router.push(doneHref.replace('{visit}', String(result.sessionId)))
               router.refresh()
          })

     const chip = (active: boolean) =>
          cn(
               'h-9 shrink-0 rounded-full border px-3 text-sm font-semibold',
               active
                    ? 'border-brand-700 bg-brand-50 text-brand-700'
                    : 'border-line bg-white text-ink hover:bg-paper',
          )

     return (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
               <section aria-labelledby="pad-title" className="min-w-0 space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                         <Link
                              href={backHref}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              <ArrowLeft aria-hidden className="size-4" />
                              {copy.back}
                         </Link>
                         <h2 id="pad-title" className="text-lg font-bold text-ink">
                              {tables
                                   ? copy.newTitle
                                   : interpolate(copy.title, { table: tableName })}
                         </h2>
                    </div>
                    <p className="text-sm text-ink-2">{copy.intro}</p>
                    <div className="relative">
                         <Search
                              aria-hidden
                              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
                         />
                         <input
                              type="search"
                              aria-label={copy.search}
                              placeholder={copy.search}
                              value={query}
                              onChange={(e) => setQuery(e.target.value)}
                              className={cn(inputClass, 'pl-9')}
                         />
                    </div>
                    <div
                         role="group"
                         aria-label={copy.categories}
                         className="flex gap-2 overflow-x-auto pb-1"
                    >
                         <button
                              type="button"
                              aria-pressed={category === null}
                              onClick={() => setCategory(null)}
                              className={chip(category === null)}
                         >
                              {copy.all}
                         </button>
                         {pad.categories.map((c) => (
                              <button
                                   key={c.id}
                                   type="button"
                                   aria-pressed={category === c.id}
                                   onClick={() => setCategory(c.id)}
                                   className={chip(category === c.id)}
                              >
                                   {pickText(c.name, locale)}
                              </button>
                         ))}
                    </div>
                    {dishes.length ? (
                         <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                              {dishes.map((dish) => {
                                   const name = pickText(dish.name, locale)
                                   const soldOut = !dish.available
                                   return (
                                        <li key={dish.id}>
                                             <button
                                                  type="button"
                                                  disabled={soldOut}
                                                  aria-label={interpolate(copy.add, { name })}
                                                  onClick={() => add(dish)}
                                                  className="flex h-full w-full flex-col items-start gap-1 rounded-2xl border border-line bg-white p-3 text-left hover:border-brand-700 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
                                             >
                                                  <span className="line-clamp-2 text-sm font-semibold text-ink">
                                                       {name}
                                                  </span>
                                                  <span className="tabular mt-auto text-sm text-ink-2">
                                                       {soldOut ? copy.soldOut : money(dish.price)}
                                                  </span>
                                             </button>
                                        </li>
                                   )
                              })}
                         </ul>
                    ) : (
                         <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-2">
                              {copy.noDishes}
                         </p>
                    )}
               </section>

               <section
                    aria-labelledby="pad-cart"
                    className="space-y-4 self-start rounded-2xl border border-line bg-paper/60 p-4"
               >
                    <h3 id="pad-cart" className="font-semibold text-ink">
                         {copy.cart}
                    </h3>
                    {tables && (
                         <label className="block text-sm font-medium text-ink">
                              {copy.tableLabel}
                              <select
                                   value={chosen ?? ''}
                                   onChange={(e) =>
                                        setChosen(e.target.value ? Number(e.target.value) : null)
                                   }
                                   className={cn(inputClass, 'mt-1.5 font-normal')}
                              >
                                   <option value="">{copy.tableNone}</option>
                                   {tables.some((t) => !t.busy) && (
                                        <optgroup label={copy.tablesFree}>
                                             {tables
                                                  .filter((t) => !t.busy)
                                                  .map((t) => (
                                                       <option key={t.id} value={t.id}>
                                                            {interpolate(m.staff.table, {
                                                                 label: t.label,
                                                            })}
                                                       </option>
                                                  ))}
                                        </optgroup>
                                   )}
                                   {tables.some((t) => t.busy) && (
                                        <optgroup label={copy.tablesBusy}>
                                             {tables
                                                  .filter((t) => t.busy)
                                                  .map((t) => (
                                                       <option key={t.id} value={t.id}>
                                                            {interpolate(m.staff.table, {
                                                                 label: t.label,
                                                            })}
                                                       </option>
                                                  ))}
                                        </optgroup>
                                   )}
                              </select>
                              <span className="mt-1 block text-xs font-normal text-ink-2">
                                   {chosen === null ? copy.tableNoneHint : copy.tableHint}
                              </span>
                         </label>
                    )}
                    {cart.lines.length ? (
                         <ul className="divide-y divide-line rounded-xl border border-line bg-white">
                              {cart.lines.map((line) => {
                                   const name = pickText(line.name, locale)
                                   return (
                                        <li key={line.id} className="flex items-center gap-2 p-2.5">
                                             <span className="min-w-0 flex-1 text-sm">
                                                  <span className="block font-medium text-ink">
                                                       {name}
                                                  </span>
                                                  {(line.optionNames.length > 0 || line.note) && (
                                                       <span className="block text-xs text-ink-2">
                                                            {[
                                                                 ...line.optionNames.map((o) =>
                                                                      pickText(o, locale),
                                                                 ),
                                                                 line.note,
                                                            ]
                                                                 .filter(Boolean)
                                                                 .join(' · ')}
                                                       </span>
                                                  )}
                                             </span>
                                             <span className="flex items-center rounded-lg border border-line">
                                                  <button
                                                       type="button"
                                                       aria-label={interpolate(copy.fewer, {
                                                            name,
                                                       })}
                                                       onClick={() =>
                                                            cart.setQuantity(
                                                                 line.id,
                                                                 line.quantity - 1,
                                                            )
                                                       }
                                                       className="flex size-8 items-center justify-center text-ink"
                                                  >
                                                       <Minus aria-hidden className="size-3.5" />
                                                  </button>
                                                  <span className="tabular w-6 text-center text-sm font-semibold">
                                                       {line.quantity}
                                                  </span>
                                                  <button
                                                       type="button"
                                                       aria-label={interpolate(copy.more, { name })}
                                                       disabled={
                                                            line.quantity >= ORDER_LIMITS.quantity
                                                       }
                                                       onClick={() =>
                                                            cart.setQuantity(
                                                                 line.id,
                                                                 line.quantity + 1,
                                                            )
                                                       }
                                                       className="flex size-8 items-center justify-center text-ink disabled:opacity-40"
                                                  >
                                                       <Plus aria-hidden className="size-3.5" />
                                                  </button>
                                             </span>
                                             <span className="tabular w-16 text-right text-sm">
                                                  {money(line.unitPrice * line.quantity)}
                                             </span>
                                        </li>
                                   )
                              })}
                         </ul>
                    ) : (
                         <p className="text-sm text-ink-2">{copy.cartEmpty}</p>
                    )}
                    <label className="block text-sm font-medium text-ink">
                         {copy.note}
                         <textarea
                              value={cart.note}
                              onChange={(e) => cart.setNote(e.target.value)}
                              maxLength={ORDER_LIMITS.orderNote}
                              rows={2}
                              placeholder={copy.notePlaceholder}
                              className={cn(inputClass, 'mt-1.5 h-auto py-2 font-normal')}
                         />
                    </label>
                    <p className="flex items-baseline justify-between text-sm text-ink-2">
                         {copy.estimate}
                         <span className="tabular text-lg font-bold text-ink">
                              {money(estimate)}
                         </span>
                    </p>
                    <button
                         type="button"
                         disabled={pending || cart.lines.length === 0}
                         onClick={send}
                         className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                         <Send aria-hidden className="size-4" />
                         {pending ? copy.sending : copy.send}
                    </button>
               </section>

               {sheet && (
                    <DishSheet
                         key={sheet.id}
                         dish={sheet}
                         isOpen
                         onOpenChange={(open) => !open && setSheet(null)}
                         onAdded={() => setSheet(null)}
                    />
               )}
          </div>
     )
}
