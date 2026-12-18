'use client'

import { Banknote, ImageIcon, Minus, Plus, Search, Send, SlidersHorizontal } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { type ReactNode, useState, useTransition } from 'react'

import type { MenuDish } from '@/modules/catalog/rules'
import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { formatMoney, interpolate } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { useFeedPart } from '@/shared/lib/use-customer-feed'
import { usePersistedState } from '@/shared/lib/use-persisted-state'
import { cn } from '@/shared/lib/utils'

import { ORDER_LIMITS, type OrderType } from '../../collections/orders/constants'
import { orderTotals } from '../../logic/totals'
import { type CartLine, CartProvider, useCart } from '../../guest/components/cart'
import { DishSheet } from '../../guest/components/dish-sheet'
import { placeStaffOrder } from '../actions'
import type { OrderPadData } from '../data'

const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/** What is on the ticket when it is sent: the new items, who it is for, the order's note */
export type PadTicket = {
     lines: CartLine[]
     guestTag: string
     note: string
}

/**
 * Computer: the menu and the ticket are two panels as tall as the screen under the POS header
 * (`--register-top`; `--register-above`: the app's top bar and padding above it; 2.5 rem: the gap
 * above the panels and the page's bottom padding), so the page itself doesn't scroll: the
 * dishes scroll in the menu, the items in the ticket, and Charge stays in sight. A short screen
 * keeps a minimum height (then the page scrolls, as on a phone).
 */
const PANEL =
     'lg:sticky lg:top-(--register-top,0px) lg:h-[calc(100dvh-var(--register-above,0px)-var(--register-top,0px)-2.5rem)] lg:min-h-[26rem]'

/**
 * The POS register (guide p.14, decision #43): the menu on the left — category chips, search, the
 * dishes (a dish with options opens its sheet first) — and the ticket on the right: what the POS
 * puts on top (`ticketTop`: which table, what was sent already), the new items with quantities and
 * a note, then "Send to kitchen" — or, with no table, "Send & charge" (paid first); a branch
 * without the Kitchen Display: "Add to bill" / "Charge" (served at once). With nothing
 * new, the ticket shows `ticketIdle` (the bill's totals, Charge). The new items stay in this
 * browser per ticket until sent; the server prices them. Search, categories and the ticket stick
 * under `--register-top` (the height of the page's own sticky header, 0 without one).
 */
export function OrderPad({
     pad,
     cartKey,
     sentTo,
     ticketLabel,
     ticketHead,
     ticketTop,
     ticketIdle,
     charge = false,
     orderType = 'takeaway',
     askGuestTag = false,
     locked,
     doneHref,
     onSend,
}: {
     pad: OrderPadData
     /** One cart per ticket: 'new' (a new sale), or the table */
     cartKey: string
     /** Who the order is for, in the "sent" toast: "Table T01" / "Takeaway" */
     sentTo: string
     /** Accessible name of the ticket */
     ticketLabel: string
     /** The ticket's header (which sale or table, Takeaway / Dine-in): stays at its top */
     ticketHead?: ReactNode
     /** Under the header, scrolling with the items: what was sent already */
     ticketTop?: ReactNode
     /** Shown while nothing new is on the ticket */
     ticketIdle?: ReactNode
     /** No table: "Send & charge" (the payment opens once sent) */
     charge?: boolean
     /** No table: how the guest eats (the New sale tab) — Takeaway or Dining */
     orderType?: OrderType
     /** New sale (no table): ask the guest's name or number ("Dara", "No. 12"), optional */
     askGuestTag?: boolean
     /** Dishes can't be added to this ticket: why (the dishes stay visible, greyed) */
     locked?: string
     /** Where to go once sent: `{visit}` is replaced by the order's visit */
     doneHref: string
     /**
      * Instead of sending to the server (the POS with no internet): takes the ticket, true once
      * it is done (paid) — the ticket is then cleared; false keeps it
      */
     onSend?: (ticket: PadTicket) => Promise<boolean>
}) {
     return (
          <CartProvider storageKey={`tok-scan:pos:${cartKey}`}>
               <Pad
                    cartKey={cartKey}
                    pad={pad}
                    sentTo={sentTo}
                    ticketLabel={ticketLabel}
                    ticketHead={ticketHead}
                    ticketTop={ticketTop}
                    ticketIdle={ticketIdle}
                    charge={charge}
                    orderType={orderType}
                    askGuestTag={askGuestTag}
                    locked={locked}
                    doneHref={doneHref}
                    onSend={onSend}
               />
          </CartProvider>
     )
}

function Pad({
     cartKey,
     pad,
     sentTo,
     ticketLabel,
     ticketHead,
     ticketTop,
     ticketIdle,
     charge,
     orderType,
     askGuestTag,
     locked,
     doneHref,
     onSend,
}: Parameters<typeof OrderPad>[0]) {
     const { m, locale } = useTranslations('ordering')
     const { m: common } = useTranslations('common')
     const copy = m.pad
     const cart = useCart()
     const router = useRouter()
     const [category, setCategory] = useState<number | null>(null)
     const [query, setQuery] = useState('')
     const [sheet, setSheet] = useState<MenuDish | null>(null)
     const [pending, startTransition] = useTransition()
     // New sale: who it is for (a name or a number), kept on this device with the cart until sent
     const [guestTag, setGuestTag, clearGuestTag] = usePersistedState(
          `tok-scan:pos:${cartKey}:guest`,
          '',
     )
     const tableId = pad.tableId
     const lines = locked ? [] : cart.lines

     const q = query.trim().toLowerCase()
     const dishes = pad.categories
          .filter((c) => category === null || c.id === category)
          .flatMap((c) => c.dishes)
          .filter((d) => !q || pickText(d.name, locale).toLowerCase().includes(q))
     // The new items' totals as the server will price them (no service charge on a takeaway, VAT)
     const totals = orderTotals(
          lines.map((l) => ({ lineTotal: l.unitPrice * l.quantity })),
          pad.taxes,
     )
     // The customer display (same computer) shows each item as it is rung up
     useFeedPart(
          'adding',
          lines.length
               ? {
                      lines: lines.map((l) => ({
                           name: pickText(l.name, locale),
                           options: l.optionNames.map((o) => pickText(o, locale)),
                           note: l.note || undefined,
                           quantity: l.quantity,
                           amount: l.unitPrice * l.quantity,
                      })),
                      totals: { ...totals, discount: 0 },
                 }
               : null,
     )
     // How many of each dish are on the ticket's new items (every option mix together)
     const inTicket = new Map<number, number>()
     for (const l of lines) inTicket.set(l.dish, (inTicket.get(l.dish) ?? 0) + l.quantity)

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

     // No internet (the page was open before it dropped): a notice, not a crash; the cart stays
     const send = () =>
          startTransition(async () => {
               try {
                    await sendNow()
               } catch {
                    toast.error(common.offline.bar)
               }
          })

     const sendNow = async () => {
          if (onSend) {
               const done = await onSend({
                    lines,
                    guestTag: askGuestTag ? guestTag.trim() : '',
                    note: cart.note.trim(),
               })
               if (done) {
                    cart.clear()
                    clearGuestTag()
               }
               return
          }
          const result = await placeStaffOrder({
               tableId,
               type: orderType,
               guestTag: askGuestTag ? guestTag.trim() : '',
               lines: lines.map(({ dish, quantity, choices, note }) => ({
                    dish,
                    quantity,
                    choices,
                    note,
               })),
               note: cart.note.trim(),
          })
          if (!result.ok) {
               toast.error(result.error === 'invalidTable' ? copy.noTable : m.errors[result.error])
               return
          }
          cart.clear()
          clearGuestTag()
          // Paid first (no table): the kitchen gets it once paid
          toast.success(
               interpolate(charge && pad.kitchen ? copy.sentHeld : copy.sent, {
                    number: result.number.slice(-4),
                    table: sentTo,
               }),
          )
          router.push(doneHref.replace('{visit}', String(result.sessionId)))
          router.refresh()
     }

     const chip = (active: boolean) =>
          cn(
               'h-9 shrink-0 rounded-full border px-3 text-sm font-semibold',
               active
                    ? 'border-brand-700 bg-brand-50 text-brand-700'
                    : 'border-line bg-white text-ink hover:bg-paper',
          )

     // Something above the new items (a header, what was sent): they are "New items"
     const hasTop = Boolean(ticketHead) || Boolean(ticketTop)

     const qtyButton = 'flex size-9 items-center justify-center text-ink disabled:opacity-40'

     return (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_25rem]">
               <section
                    aria-label={copy.menu}
                    className={cn(
                         'min-w-0 space-y-3 rounded-3xl border border-line bg-white p-4',
                         PANEL,
                         'lg:overflow-y-auto lg:overscroll-contain',
                    )}
               >
                    {/* Phone: stays under the POS header (`--register-top`) while the page scrolls;
                        computer: at the very top of the menu panel, which scrolls on its own (-1 rem: sticky
                        counts from inside the panel's padding) */}
                    <div className="sticky top-[calc(3.5rem+var(--register-top,0px))] z-20 -mx-4 -mt-4 space-y-3 rounded-t-3xl bg-white px-4 pt-4 pb-2 lg:-top-4 lg:rounded-none">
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
                    </div>
                    {locked && (
                         <p className="rounded-xl bg-paper px-3 py-2 text-sm text-ink-2">
                              {locked}
                         </p>
                    )}
                    {dishes.length ? (
                         <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                              {dishes.map((dish) => {
                                   const name = pickText(dish.name, locale)
                                   const soldOut = !dish.available
                                   const count = inTicket.get(dish.id) ?? 0
                                   return (
                                        <li key={dish.id}>
                                             <button
                                                  type="button"
                                                  disabled={soldOut || Boolean(locked)}
                                                  aria-label={interpolate(copy.add, { name })}
                                                  onClick={() => add(dish)}
                                                  className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-white text-left hover:border-brand-700 hover:bg-brand-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                                             >
                                                  <span className="relative flex aspect-4/3 w-full items-center justify-center overflow-hidden bg-paper text-ink-3">
                                                       {dish.photo ? (
                                                            // eslint-disable-next-line @next/next/no-img-element -- stored photo (local or blob storage)
                                                            <img
                                                                 src={dish.photo.url}
                                                                 alt=""
                                                                 loading="lazy"
                                                                 className="size-full object-cover"
                                                            />
                                                       ) : (
                                                            <ImageIcon
                                                                 aria-hidden
                                                                 className="size-6"
                                                            />
                                                       )}
                                                       {dish.badge !== 'none' && (
                                                            <span className="absolute top-2 left-2 rounded-full bg-saffron-500 px-2 py-0.5 text-xs font-semibold text-ink shadow-sm">
                                                                 {copy.badges[dish.badge]}
                                                            </span>
                                                       )}
                                                       {count > 0 && (
                                                            <span
                                                                 title={interpolate(copy.inTicket, {
                                                                      count: String(count),
                                                                 })}
                                                                 className="tabular absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white ring-2 ring-white"
                                                            >
                                                                 {count}
                                                            </span>
                                                       )}
                                                       {dish.optionGroups.length > 0 && (
                                                            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-ink shadow-sm">
                                                                 <SlidersHorizontal
                                                                      aria-hidden
                                                                      className="size-3"
                                                                 />
                                                                 {copy.options}
                                                            </span>
                                                       )}
                                                       {soldOut && (
                                                            <span className="absolute inset-0 flex items-center justify-center bg-white/60">
                                                                 <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">
                                                                      {copy.soldOut}
                                                                 </span>
                                                            </span>
                                                       )}
                                                  </span>
                                                  <span className="flex flex-1 flex-col gap-1 p-2.5">
                                                       <span className="line-clamp-2 text-sm font-semibold text-ink">
                                                            {name}
                                                       </span>
                                                       <span className="tabular mt-auto text-sm font-semibold text-brand-700">
                                                            {soldOut
                                                                 ? copy.soldOut
                                                                 : money(dish.price)}
                                                       </span>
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
                    aria-label={ticketLabel}
                    className={cn(
                         'flex flex-col gap-4 rounded-3xl border border-line bg-white p-4',
                         PANEL,
                         'lg:overflow-y-auto',
                    )}
               >
                    {/* Which sale or table, Takeaway / Dine-in: always at the top */}
                    {ticketHead && <div className="shrink-0 space-y-4">{ticketHead}</div>}
                    {/* What is on the ticket: scrolls on its own on a computer */}
                    <div className="space-y-4 lg:-mx-4 lg:min-h-32 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain lg:px-4">
                         {ticketTop}
                         {lines.length > 0 && (
                              <div className="space-y-3">
                                   {hasTop && (
                                        <h3 className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
                                             {copy.newItems}
                                        </h3>
                                   )}
                                   <ul aria-label={copy.cart} className="divide-y divide-line">
                                        {lines.map((line) => {
                                             const name = pickText(line.name, locale)
                                             return (
                                                  <li
                                                       key={line.id}
                                                       className="flex items-center gap-2 py-2"
                                                  >
                                                       <span className="min-w-0 flex-1 text-sm">
                                                            <span className="block font-medium text-ink">
                                                                 {name}
                                                            </span>
                                                            {(line.optionNames.length > 0 ||
                                                                 line.note) && (
                                                                 <span className="block text-xs text-ink-2">
                                                                      {[
                                                                           ...line.optionNames.map(
                                                                                (o) =>
                                                                                     pickText(
                                                                                          o,
                                                                                          locale,
                                                                                     ),
                                                                           ),
                                                                           line.note,
                                                                      ]
                                                                           .filter(Boolean)
                                                                           .join(' · ')}
                                                                 </span>
                                                            )}
                                                       </span>
                                                       <span className="flex items-center rounded-xl border border-line">
                                                            <button
                                                                 type="button"
                                                                 aria-label={interpolate(
                                                                      copy.fewer,
                                                                      {
                                                                           name,
                                                                      },
                                                                 )}
                                                                 onClick={() =>
                                                                      cart.setQuantity(
                                                                           line.id,
                                                                           line.quantity - 1,
                                                                      )
                                                                 }
                                                                 className={qtyButton}
                                                            >
                                                                 <Minus
                                                                      aria-hidden
                                                                      className="size-3.5"
                                                                 />
                                                            </button>
                                                            <span className="tabular w-6 text-center text-sm font-semibold">
                                                                 {line.quantity}
                                                            </span>
                                                            <button
                                                                 type="button"
                                                                 aria-label={interpolate(
                                                                      copy.more,
                                                                      {
                                                                           name,
                                                                      },
                                                                 )}
                                                                 disabled={
                                                                      line.quantity >=
                                                                      ORDER_LIMITS.quantity
                                                                 }
                                                                 onClick={() =>
                                                                      cart.setQuantity(
                                                                           line.id,
                                                                           line.quantity + 1,
                                                                      )
                                                                 }
                                                                 className={qtyButton}
                                                            >
                                                                 <Plus
                                                                      aria-hidden
                                                                      className="size-3.5"
                                                                 />
                                                            </button>
                                                       </span>
                                                       <span className="tabular w-16 text-right text-sm">
                                                            {money(line.unitPrice * line.quantity)}
                                                       </span>
                                                  </li>
                                             )
                                        })}
                                   </ul>
                                   {askGuestTag && (
                                        <label className="block text-sm font-medium text-ink">
                                             {copy.guestTag}
                                             <input
                                                  value={guestTag}
                                                  onChange={(e) => setGuestTag(e.target.value)}
                                                  maxLength={ORDER_LIMITS.guestTag}
                                                  placeholder={copy.guestTagPlaceholder}
                                                  autoComplete="off"
                                                  className={cn(inputClass, 'mt-1.5 font-normal')}
                                             />
                                        </label>
                                   )}
                                   <label className="block text-sm font-medium text-ink">
                                        {pad.kitchen ? copy.note : copy.noteNoKitchen}
                                        <textarea
                                             value={cart.note}
                                             onChange={(e) => cart.setNote(e.target.value)}
                                             maxLength={ORDER_LIMITS.orderNote}
                                             rows={2}
                                             placeholder={copy.notePlaceholder}
                                             className={cn(
                                                  inputClass,
                                                  'mt-1.5 h-auto py-2 font-normal',
                                             )}
                                        />
                                   </label>
                              </div>
                         )}
                         {lines.length === 0 && !ticketIdle && (
                              <p className="text-sm text-ink-2">{copy.cartEmpty}</p>
                         )}
                    </div>
                    {/* The totals and the button: always in sight at the bottom (name and note scroll with
                        the items, so the items keep the room) */}
                    {lines.length > 0 ? (
                         <div className="shrink-0 space-y-3">
                              <dl className="tabular space-y-1 border-t border-line pt-3 text-sm">
                                   <div className="flex justify-between text-ink-2">
                                        <dt>{copy.subtotal}</dt>
                                        <dd>{money(totals.subtotal)}</dd>
                                   </div>
                                   {totals.serviceCharge > 0 && (
                                        <div className="flex justify-between text-ink-2">
                                             <dt>{copy.serviceCharge}</dt>
                                             <dd>{money(totals.serviceCharge)}</dd>
                                        </div>
                                   )}
                                   {totals.vat > 0 && (
                                        <div className="flex justify-between text-ink-2">
                                             <dt>{copy.vat}</dt>
                                             <dd>{money(totals.vat)}</dd>
                                        </div>
                                   )}
                                   <div className="mt-2 flex items-baseline justify-between rounded-xl bg-brand-50 px-3 py-2 font-bold text-ink">
                                        <dt>{hasTop ? copy.totalNew : copy.total}</dt>
                                        <dd className="text-lg">{money(totals.total)}</dd>
                                   </div>
                              </dl>
                              <button
                                   type="button"
                                   disabled={pending}
                                   onClick={send}
                                   className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[0.9375rem] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                              >
                                   {charge ? (
                                        <Banknote aria-hidden className="size-4" />
                                   ) : (
                                        <Send aria-hidden className="size-4" />
                                   )}
                                   {pending
                                        ? copy.sending
                                        : charge
                                          ? pad.kitchen
                                               ? copy.sendCharge
                                               : copy.chargeNow
                                          : pad.kitchen
                                            ? copy.send
                                            : copy.addToBill}
                              </button>
                         </div>
                    ) : (
                         ticketIdle && <div className="shrink-0">{ticketIdle}</div>
                    )}
               </section>

               {sheet && (
                    <DishSheet
                         key={sheet.id}
                         dish={sheet}
                         isOpen
                         onOpenChange={(open) => !open && setSheet(null)}
                         onAdded={() => setSheet(null)}
                         staff
                    />
               )}
          </div>
     )
}
