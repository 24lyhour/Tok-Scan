'use client'

import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { useTranslations } from '@/i18n/client'
import { inputClass } from '@/shared/components/form'
import { toast } from '@/shared/components/toast'
import { ModalBody, ModalFooter, TokScanModal } from '@/shared/components/tok-scan-modal'
import { formatMoney, interpolate, plural } from '@/shared/i18n/format'
import { pickText } from '@/shared/i18n/translated-text'
import { cn } from '@/shared/lib/utils'

import { ORDER_LIMITS } from '../../collections/orders/constants'
import { orderTotals, type TaxSettings } from '../../logic/totals'
import { placeOrder } from '../order/actions'
import { useCart } from './cart'

/**
 * The cart (guide S02 sticky bar + S04): "View cart · 5 items · $29.50" in the thumb zone; the
 * sheet edits quantities and notes, shows the estimated total (the server prices the order), and
 * "Send order" asks once more (flow 4) before sending it to the kitchen.
 */
export function CartBar({
     table,
     taxes,
     ordersHref,
     preview = false,
}: {
     /** The QR code's address parts — the server finds the table from them again */
     table: { org: string; label: string; key: string; name: string }
     taxes: TaxSettings
     /** The guest's orders page; `{number}` is replaced by the new order's number */
     ordersHref: string
     /** The owner's preview: the cart works, sending to the kitchen doesn't */
     preview?: boolean
}) {
     const { m, locale } = useTranslations('ordering')
     const copy = m.guest
     const cart = useCart()
     const router = useRouter()
     const [open, setOpen] = useState(false)
     const [confirming, setConfirming] = useState(false)
     const [pending, startTransition] = useTransition()

     const lines = cart.lines.map((l) => ({ ...l, lineTotal: l.unitPrice * l.quantity }))
     const totals = orderTotals(lines, taxes)
     const items = plural(locale, cart.count, copy.items)

     const send = () =>
          startTransition(async () => {
               const result = await placeOrder({
                    org: table.org,
                    table: table.label,
                    key: table.key,
                    note: cart.note,
                    lines: cart.lines.map((l) => ({
                         dish: l.dish,
                         quantity: l.quantity,
                         choices: l.choices,
                         note: l.note,
                    })),
               })
               if (!result.ok) {
                    setConfirming(false)
                    toast.error(m.errors[result.error])
                    return
               }
               cart.clear()
               setConfirming(false)
               setOpen(false)
               router.push(ordersHref.replace('{number}', encodeURIComponent(result.number)))
          })

     if (cart.count === 0) return null

     return (
          <>
               <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                    <button
                         type="button"
                         onClick={() => setOpen(true)}
                         className="mx-auto flex h-14 w-full max-w-md items-center gap-3 rounded-2xl bg-ink px-4 text-white shadow-popover"
                    >
                         <span className="relative">
                              <ShoppingBag aria-hidden className="size-5" />
                              <span className="tabular absolute -top-2 -right-2.5 flex min-w-5 items-center justify-center rounded-full bg-saffron-500 px-1 text-[0.6875rem] font-bold text-ink">
                                   {cart.count}
                              </span>
                         </span>
                         <span className="flex-1 text-left text-sm font-semibold">
                              {copy.viewCart} · {items}
                         </span>
                         <span className="tabular text-sm font-bold">
                              {formatMoney(totals.subtotal)}
                         </span>
                    </button>
               </div>

               <TokScanModal
                    title={interpolate(copy.cartTitle, { table: table.name })}
                    placement="bottom"
                    height="auto"
                    isOpen={open}
                    onOpenChange={setOpen}
               >
                    <ModalBody className="space-y-4 pb-4">
                         <ul className="divide-y divide-line">
                              {cart.lines.map((line) => {
                                   const name = pickText(line.name, locale)
                                   const options = line.optionNames.map((o) => pickText(o, locale))
                                   return (
                                        <li key={line.id} className="flex items-start gap-3 py-3">
                                             <div className="min-w-0 flex-1">
                                                  <p className="font-semibold text-ink">{name}</p>
                                                  {options.length > 0 && (
                                                       <p className="text-xs text-ink-2">
                                                            {options.join(' · ')}
                                                       </p>
                                                  )}
                                                  {line.note && (
                                                       <p className="mt-0.5 text-xs font-medium text-saffron-600">
                                                            “{line.note}”
                                                       </p>
                                                  )}
                                                  <p className="tabular mt-1 text-sm font-semibold text-ink">
                                                       {formatMoney(line.unitPrice * line.quantity)}
                                                  </p>
                                             </div>
                                             <div className="flex items-center gap-1">
                                                  <button
                                                       type="button"
                                                       aria-label={interpolate(copy.remove, {
                                                            name,
                                                       })}
                                                       onClick={() => cart.remove(line.id)}
                                                       className="flex size-9 items-center justify-center rounded-lg text-ink-2 hover:text-error"
                                                  >
                                                       <Trash2 aria-hidden className="size-4" />
                                                  </button>
                                                  <div className="flex items-center rounded-xl border border-line">
                                                       <button
                                                            type="button"
                                                            aria-label={`${copy.fewer} · ${name}`}
                                                            onClick={() =>
                                                                 cart.setQuantity(
                                                                      line.id,
                                                                      line.quantity - 1,
                                                                 )
                                                            }
                                                            className="flex size-9 items-center justify-center text-ink"
                                                       >
                                                            <Minus aria-hidden className="size-4" />
                                                       </button>
                                                       <span className="tabular w-5 text-center text-sm font-semibold">
                                                            {line.quantity}
                                                       </span>
                                                       <button
                                                            type="button"
                                                            aria-label={`${copy.more} · ${name}`}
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
                                                            className="flex size-9 items-center justify-center text-ink disabled:opacity-40"
                                                       >
                                                            <Plus aria-hidden className="size-4" />
                                                       </button>
                                                  </div>
                                             </div>
                                        </li>
                                   )
                              })}
                         </ul>
                         <label className="block text-sm font-semibold text-ink">
                              {copy.orderNote}
                              <textarea
                                   value={cart.note}
                                   onChange={(e) => cart.setNote(e.target.value)}
                                   maxLength={ORDER_LIMITS.orderNote}
                                   rows={2}
                                   placeholder={copy.orderNotePlaceholder}
                                   className={cn(inputClass, 'mt-2 h-auto py-2.5 font-normal')}
                              />
                         </label>
                         <dl className="tabular space-y-1.5 rounded-xl bg-paper p-4 text-sm">
                              <div className="flex justify-between text-ink-2">
                                   <dt>
                                        {copy.subtotal} ({items})
                                   </dt>
                                   <dd>{formatMoney(totals.subtotal)}</dd>
                              </div>
                              {totals.serviceCharge > 0 && (
                                   <div className="flex justify-between text-ink-2">
                                        <dt>
                                             {interpolate(copy.serviceCharge, {
                                                  percent: taxes.serviceChargePercent ?? 0,
                                             })}
                                        </dt>
                                        <dd>{formatMoney(totals.serviceCharge)}</dd>
                                   </div>
                              )}
                              {totals.vat > 0 && (
                                   <div className="flex justify-between text-ink-2">
                                        <dt>
                                             {interpolate(copy.vat, {
                                                  percent: taxes.vatPercent ?? 0,
                                             })}
                                        </dt>
                                        <dd>{formatMoney(totals.vat)}</dd>
                                   </div>
                              )}
                              <div className="flex justify-between border-t border-line pt-2 font-bold text-ink">
                                   <dt>{copy.estimated}</dt>
                                   <dd>{formatMoney(totals.total)}</dd>
                              </div>
                         </dl>
                         <p className="text-xs text-ink-2">{copy.payLater}</p>
                    </ModalBody>
                    <ModalFooter>
                         <button
                              type="button"
                              onClick={() => setConfirming(true)}
                              disabled={preview}
                              className="h-12 w-full rounded-xl bg-saffron-500 px-4 text-sm font-semibold text-ink hover:bg-saffron-600 disabled:cursor-not-allowed disabled:opacity-50"
                         >
                              {preview
                                   ? copy.previewSend
                                   : `${copy.send} · ${formatMoney(totals.total)}`}
                         </button>
                    </ModalFooter>
               </TokScanModal>

               <TokScanModal
                    title={copy.confirmTitle}
                    description={copy.confirmBody}
                    role="alertdialog"
                    size="sm"
                    hideClose
                    isOpen={confirming}
                    onOpenChange={(next) => !pending && setConfirming(next)}
               >
                    <ModalFooter bordered={false}>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={() => setConfirming(false)}
                              className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                         >
                              {copy.keepEditing}
                         </button>
                         <button
                              type="button"
                              disabled={pending}
                              onClick={send}
                              className="h-11 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-70"
                         >
                              {pending ? copy.sending : copy.send}
                         </button>
                    </ModalFooter>
               </TokScanModal>
          </>
     )
}
